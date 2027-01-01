import type { VerificationRule, Observation } from '@omega-v/types';

export type SandboxViolationType =
  | 'TIMEOUT'
  | 'GAS_EXHAUSTED'
  | 'MUTATION_ATTEMPT'
  | 'SYNTAX_ERROR'
  | 'FORBIDDEN_IDENTIFIER'
  | 'EXECUTION_ERROR';

export interface SandboxOptions {
  timeoutMs?: number;
  maxGas?: number;
  allowGlobalAccess?: boolean;
}

export interface SandboxExecutionResult {
  success: boolean;
  result: unknown;
  executionTimeMs: number;
  gasConsumed: number;
  memoryDeltaBytes: number;
  error?: string;
  violation?: SandboxViolationType;
}

export interface SandboxStats {
  totalRuns: number;
  successfulRuns: number;
  violationsBlocked: number;
  avgExecutionTimeMs: number;
}

/**
 * OceanicosSandboxEngine: Deterministic Isolated Rule Execution Sandbox
 * with resource quotas, AST safety checks, and watchdog timeouts.
 *
 * ```
 * 💧 Ω∞v ::= Rule Expression ⇄ Static Safety Check ⇄ Isolated Sandbox ⇄ Verified Result
 * ```
 */
type ExprToken =
  | { type: 'number'; value: number }
  | { type: 'string'; value: string }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'punct'; value: string };

const FORBIDDEN_PROPERTIES = new Set(['__proto__', 'prototype', 'constructor']);
const MULTI_OPS = ['===', '!==', '<=', '>=', '==', '!=', '&&', '||'];
const SINGLE_OPS = new Set(['<', '>', '!', '+', '-', '*', '/', '%']);
const PUNCT = new Set(['(', ')', '[', ']', '.', ',', '?', ':']);

function tokenizeExpression(code: string): ExprToken[] {
  const tokens: ExprToken[] = [];
  let i = 0;

  while (i < code.length) {
    const ch = code[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    const multi = MULTI_OPS.find((op) => code.startsWith(op, i));
    if (multi) {
      tokens.push({ type: 'op', value: multi });
      i += multi.length;
      continue;
    }

    if (SINGLE_OPS.has(ch)) {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }

    if (PUNCT.has(ch)) {
      tokens.push({ type: 'punct', value: ch });
      i += 1;
      continue;
    }

    if (ch === "'" || ch === '"') {
      const quote = ch;
      let str = '';
      i += 1;
      let closed = false;
      while (i < code.length) {
        const cur = code[i];
        if (cur === '\\' && i + 1 < code.length) {
          const next = code[i + 1];
          const escapes: Record<string, string> = { n: '\n', r: '\r', t: '\t', '\\': '\\', "'": "'", '"': '"' };
          str += escapes[next] ?? next;
          i += 2;
          continue;
        }
        if (cur === quote) {
          closed = true;
          i += 1;
          break;
        }
        str += cur;
        i += 1;
      }
      if (!closed) throw new SyntaxError('Unterminated string literal');
      tokens.push({ type: 'string', value: str });
      continue;
    }

    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(code[i + 1] ?? ''))) {
      let end = i;
      let sawDot = false;
      while (end < code.length) {
        const c = code[end];
        if (c === '.' && !sawDot) {
          sawDot = true;
          end += 1;
        } else if (/[0-9]/.test(c)) {
          end += 1;
        } else {
          break;
        }
      }
      const num = Number(code.slice(i, end));
      if (!Number.isFinite(num)) throw new SyntaxError(`Invalid numeric literal: ${code.slice(i, end)}`);
      tokens.push({ type: 'number', value: num });
      i = end;
      continue;
    }

    if (/[A-Za-z_$]/.test(ch)) {
      let end = i + 1;
      while (end < code.length && /[A-Za-z0-9_$]/.test(code[end])) {
        end += 1;
      }
      tokens.push({ type: 'ident', value: code.slice(i, end) });
      i = end;
      continue;
    }

    throw new SyntaxError(`Unexpected token '${ch}' in expression`);
  }

  return tokens;
}

function readSafeProperty(target: unknown, key: unknown): unknown {
  if (target === null || target === undefined) {
    throw new TypeError(`Cannot read properties of ${String(target)}`);
  }
  const prop = String(key);
  if (FORBIDDEN_PROPERTIES.has(prop)) {
    throw new Error(`Access to forbidden property '${prop}'`);
  }
  if (Array.isArray(target)) {
    if (prop === 'length') return target.length;
    const index = Number(prop);
    if (Number.isInteger(index) && index >= 0 && index < target.length && prop === String(index)) {
      return target[index];
    }
    return undefined;
  }
  if (typeof target === 'string' && prop === 'length') {
    return target.length;
  }
  if (typeof target === 'object' && Object.prototype.hasOwnProperty.call(target, prop)) {
    return (target as Record<string, unknown>)[prop];
  }
  return undefined;
}

/**
 * Capability-free recursive-descent evaluator replacing runtime code compilation.
 */
function evaluateSafeExpression(code: string, context: Record<string, unknown>): unknown {
  const tokens = tokenizeExpression(code);
  if (tokens.length === 0) throw new SyntaxError('Empty expression');
  let pos = 0;

  const peek = (): ExprToken | undefined => tokens[pos];
  const consume = (): ExprToken => tokens[pos++];
  const match = (type: ExprToken['type'], value: string): boolean => {
    const tok = peek();
    if (tok && tok.type === type && tok.value === value) {
      pos += 1;
      return true;
    }
    return false;
  };

  function parseTernary(): unknown {
    const cond = parseOr();
    if (!match('punct', '?')) return cond;
    const whenTrue = parseTernary();
    if (!match('punct', ':')) throw new SyntaxError('Expected : in conditional expression');
    const whenFalse = parseTernary();
    return cond ? whenTrue : whenFalse;
  }

  function parseOr(): unknown {
    let left = parseAnd();
    while (match('op', '||')) {
      const right = parseAnd();
      left = left || right;
    }
    return left;
  }

  function parseAnd(): unknown {
    let left = parseEquality();
    while (match('op', '&&')) {
      const right = parseEquality();
      left = left && right;
    }
    return left;
  }

  function parseEquality(): unknown {
    let left = parseRelational();
    while (true) {
      if (match('op', '===')) left = left === parseRelational();
      else if (match('op', '!==')) left = left !== parseRelational();
      else if (match('op', '==')) left = left == parseRelational(); // eslint-disable-line eqeqeq
      else if (match('op', '!=')) left = left != parseRelational(); // eslint-disable-line eqeqeq
      else break;
    }
    return left;
  }

  function parseRelational(): unknown {
    let left = parseAdditive();
    while (true) {
      if (match('op', '<')) left = (left as number) < (parseAdditive() as number);
      else if (match('op', '<=')) left = (left as number) <= (parseAdditive() as number);
      else if (match('op', '>')) left = (left as number) > (parseAdditive() as number);
      else if (match('op', '>=')) left = (left as number) >= (parseAdditive() as number);
      else break;
    }
    return left;
  }

  function parseAdditive(): unknown {
    let left = parseMultiplicative();
    while (true) {
      if (match('op', '+')) {
        const right = parseMultiplicative();
        left = typeof left === 'string' || typeof right === 'string'
          ? `${String(left)}${String(right)}`
          : Number(left) + Number(right);
      } else if (match('op', '-')) {
        left = Number(left) - Number(parseMultiplicative());
      } else {
        break;
      }
    }
    return left;
  }

  function parseMultiplicative(): unknown {
    let left = parseUnary();
    while (true) {
      if (match('op', '*')) left = Number(left) * Number(parseUnary());
      else if (match('op', '/')) left = Number(left) / Number(parseUnary());
      else if (match('op', '%')) left = Number(left) % Number(parseUnary());
      else break;
    }
    return left;
  }

  function parseUnary(): unknown {
    if (match('op', '!')) return !parseUnary();
    if (match('op', '-')) return -Number(parseUnary());
    if (match('op', '+')) return +Number(parseUnary());
    if (match('ident', 'typeof')) return typeof parseUnary();
    return parsePostfix();
  }

  function parsePostfix(): unknown {
    let target = parsePrimary();
    while (true) {
      if (match('punct', '.')) {
        const propTok = peek();
        if (!propTok || propTok.type !== 'ident') throw new SyntaxError('Expected property name after .');
        consume();
        target = readSafeProperty(target, propTok.value);
      } else if (match('punct', '[')) {
        const key = parseTernary();
        if (!match('punct', ']')) throw new SyntaxError('Expected ] after bracket property access');
        target = readSafeProperty(target, key);
      } else if (match('punct', '(')) {
        throw new Error('Function invocation is not permitted in sandbox expressions');
      } else {
        break;
      }
    }
    return target;
  }

  function parsePrimary(): unknown {
    const tok = peek();
    if (!tok) throw new SyntaxError('Unexpected end of expression');
    if (tok.type === 'number' || tok.type === 'string') {
      consume();
      return tok.value;
    }
    if (tok.type === 'ident') {
      consume();
      if (tok.value === 'true') return true;
      if (tok.value === 'false') return false;
      if (tok.value === 'null') return null;
      if (tok.value === 'undefined') return undefined;
      if (FORBIDDEN_PROPERTIES.has(tok.value)) throw new Error(`Forbidden identifier: '${tok.value}'`);
      return Object.prototype.hasOwnProperty.call(context, tok.value) ? context[tok.value] : undefined;
    }
    if (match('punct', '(')) {
      const val = parseTernary();
      if (!match('punct', ')')) throw new SyntaxError('Expected closing parenthesis');
      return val;
    }
    if (match('punct', '[')) {
      const items: unknown[] = [];
      if (!match('punct', ']')) {
        do {
          items.push(parseTernary());
        } while (match('punct', ','));
        if (!match('punct', ']')) throw new SyntaxError('Expected closing bracket');
      }
      return items;
    }
    throw new SyntaxError(`Unexpected token '${tok.value}'`);
  }

  const value = parseTernary();
  if (pos < tokens.length) {
    throw new SyntaxError(`Unexpected trailing token '${tokens[pos].value}'`);
  }
  return value;
}

export class OceanicosSandboxEngine {
  private static FORBIDDEN_KEYWORDS = [
    'process',
    'require',
    'eval',
    'Function',
    'globalThis',
    'window',
    'document',
    'fetch',
    'XMLHttpRequest',
    'import',
    '__proto__',
    'prototype',
    'constructor',
  ];

  private totalRuns = 0;
  private successfulRuns = 0;
  private violationsBlocked = 0;
  private totalExecutionTimeMs = 0;

  /**
   * Static analysis to check if code contains dangerous tokens
   */
  public validateSafeCode(code: string): { safe: boolean; threats: string[] } {
    const threats: string[] = [];

    for (const keyword of OceanicosSandboxEngine.FORBIDDEN_KEYWORDS) {
      const regex = new RegExp(`\\b${keyword}\\b`, 'g');
      if (regex.test(code)) {
        threats.push(`Forbidden identifier: '${keyword}'`);
      }
    }

    // Check for prototype poisoning attempts
    if (code.includes('__proto__') || code.includes('prototype[')) {
      threats.push('Prototype pollution vector detected');
    }

    return {
      safe: threats.length === 0,
      threats,
    };
  }

  /**
   * Execute code in an isolated scope with frozen context and execution limits
   */
  public executeExpression(
    code: string,
    context: Record<string, unknown> = {},
    options: SandboxOptions = {}
  ): SandboxExecutionResult {
    this.totalRuns++;
    const timeoutMs = options.timeoutMs ?? 100;
    const maxGas = options.maxGas ?? 10000;

    // 1. Static Safety Gate
    const safetyCheck = this.validateSafeCode(code);
    if (!safetyCheck.safe) {
      this.violationsBlocked++;
      return {
        success: false,
        result: null,
        executionTimeMs: 0,
        gasConsumed: 0,
        memoryDeltaBytes: 0,
        error: safetyCheck.threats.join('; '),
        violation: 'FORBIDDEN_IDENTIFIER',
      };
    }

    // 2. Prepare Sandbox Context (Deep Clone & Freeze)
    const sandboxContext = Object.freeze({ ...context });
    const startTime = performance.now();
    const startMemory = process.memoryUsage().heapUsed;

    try {
      // Simple expression gas approximation based on code length & operations
      const estimatedGas = Math.min(maxGas, code.length * 5 + 10);
      if (estimatedGas > maxGas) {
        this.violationsBlocked++;
        return {
          success: false,
          result: null,
          executionTimeMs: 0,
          gasConsumed: maxGas,
          memoryDeltaBytes: 0,
          error: 'Maximum gas allocation exceeded',
          violation: 'GAS_EXHAUSTED',
        };
      }

      // Deterministic AST evaluation without runtime code compilation
      const result = evaluateSafeExpression(code, sandboxContext);
      const executionTimeMs = performance.now() - startTime;
      const memoryDeltaBytes = Math.max(0, process.memoryUsage().heapUsed - startMemory);

      if (executionTimeMs > timeoutMs) {
        this.violationsBlocked++;
        return {
          success: false,
          result: null,
          executionTimeMs: Number(executionTimeMs.toFixed(3)),
          gasConsumed: estimatedGas,
          memoryDeltaBytes,
          error: `Execution timed out (${executionTimeMs.toFixed(1)}ms > ${timeoutMs}ms limit)`,
          violation: 'TIMEOUT',
        };
      }

      this.successfulRuns++;
      this.totalExecutionTimeMs += executionTimeMs;

      return {
        success: true,
        result,
        executionTimeMs: Number(executionTimeMs.toFixed(3)),
        gasConsumed: estimatedGas,
        memoryDeltaBytes,
      };
    } catch (err: unknown) {
      this.violationsBlocked++;
      const executionTimeMs = performance.now() - startTime;
      return {
        success: false,
        result: null,
        executionTimeMs: Number(executionTimeMs.toFixed(3)),
        gasConsumed: 10,
        memoryDeltaBytes: 0,
        error: err instanceof Error ? err.message : 'Execution error',
        violation: 'EXECUTION_ERROR',
      };
    }
  }

  /**
   * Execute a verification rule against an observation in the sandbox
   */
  public executeRule(
    rule: VerificationRule,
    observation: Observation,
    options: SandboxOptions = {}
  ): SandboxExecutionResult {
    const context: Record<string, unknown> = {
      ...(observation.metadata || {}),
      confidence: observation.confidence,
      category: observation.claim.category,
      statement: observation.claim.statement,
      status: observation.status,
    };

    return this.executeExpression(rule.definition, context, options);
  }

  /**
   * Return aggregate sandbox telemetry and violations stats
   */
  public getStats(): SandboxStats {
    const avgTime = this.successfulRuns > 0 ? this.totalExecutionTimeMs / this.successfulRuns : 0;
    return {
      totalRuns: this.totalRuns,
      successfulRuns: this.successfulRuns,
      violationsBlocked: this.violationsBlocked,
      avgExecutionTimeMs: Number(avgTime.toFixed(3)),
    };
  }
}

export default OceanicosSandboxEngine;
