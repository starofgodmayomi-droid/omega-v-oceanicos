import { Opcode, Instruction, IRProgram } from '@omega-v/ir';

/**
 * Oceanicum Compiler: Compiles human-readable rule definitions into Oceanicum IR programs
 */
export class RuleCompiler {
  private tokenizeLogicalOperators(ruleDefinition: string): string[] {
    const out: string[] = [];
    let cursor = 0;
    const len = ruleDefinition.length;
    while (cursor < len) {
      let sepIdx = -1;
      let opLen = 0;
      for (let i = cursor; i < len - 1; i += 1) {
        if (i > cursor && /\s/.test(ruleDefinition[i - 1])) {
          const two = ruleDefinition.slice(i, i + 2);
          if ((two === '&&' || two === '||') && i + 2 < len && /\s/.test(ruleDefinition[i + 2])) {
            sepIdx = i;
            opLen = 2;
            break;
          }
        }
      }
      if (sepIdx === -1) {
        out.push(ruleDefinition.slice(cursor));
        break;
      }
      out.push(ruleDefinition.slice(cursor, sepIdx));
      out.push(ruleDefinition.slice(sepIdx, sepIdx + opLen));
      cursor = sepIdx + opLen;
    }
    return out;
  }

  private parseBinaryExpression(token: string): [string, string, string] | null {
    let idx = 0;
    while (idx < token.length && /[a-zA-Z0-9_.]/.test(token[idx])) {
      idx += 1;
    }
    if (idx === 0) return null;
    const field = token.slice(0, idx);

    while (idx < token.length && /\s/.test(token[idx])) {
      idx += 1;
    }

    const operators = ['==', '!=', '<=', '>=', 'contains', '<', '>'] as const;
    let matchedOp = '';
    const remainder = token.slice(idx);
    const lowerRemainder = remainder.toLowerCase();
    for (const op of operators) {
      if (lowerRemainder.startsWith(op)) {
        matchedOp = remainder.slice(0, op.length);
        idx += op.length;
        break;
      }
    }
    if (!matchedOp) return null;

    if (idx >= token.length || !/\s/.test(token[idx])) return null;
    while (idx < token.length && /\s/.test(token[idx])) {
      idx += 1;
    }
    const rawVal = token.slice(idx);
    if (!rawVal) return null;
    return [field, matchedOp, rawVal];
  }

  /**
   * Compile a rule definition string into an IRProgram
   *
   * Supported patterns:
   *  - `responseTime < 100`
   *  - `statusCode == 200`
   *  - `responseTime < 100 && statusCode == 200`
   *  - `status == "ok"`
   */
  public compile(ruleName: string, ruleDefinition: string, version: string = '1.0.0'): IRProgram {
    const instructions: Instruction[] = [];
    const tokens = this.tokenizeLogicalOperators(ruleDefinition);

    let pendingLogicalOp: Opcode | null = null;

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i].trim();

      if (token === '&&') {
        pendingLogicalOp = Opcode.AND;
        continue;
      }
      if (token === '||') {
        pendingLogicalOp = Opcode.OR;
        continue;
      }

      // Check between operator: `field between min max`
      const betweenMatch = token.match(/^([a-zA-Z0-9_.]+)\s+between\s+([0-9.]+)\s+([0-9.]+)$/i);
      if (betweenMatch) {
        const [, field, minStr, maxStr] = betweenMatch;
        const fullPath = field.startsWith('metadata.') ? field : `metadata.${field}`;
        instructions.push({ opcode: Opcode.LOAD, operand: fullPath });
        instructions.push({ opcode: Opcode.CONST, operand: Number(minStr) });
        instructions.push({ opcode: Opcode.CONST, operand: Number(maxStr) });
        instructions.push({ opcode: Opcode.BETWEEN });
      } else {
        // Parse binary expression: `left op right`
        const match = this.parseBinaryExpression(token);
        if (!match) {
          throw new Error(
            `Compiler Syntax Error: Unable to parse expression '${token}' in rule '${ruleName}'`
          );
        }

        // Reject if the parsed value starts with operator characters (e.g. <<< or ==)
        const rawValCheck = match[2].trim();
        if (/^[<>=!]/.test(rawValCheck)) {
          throw new Error(
            `Compiler Syntax Error: Invalid value '${rawValCheck}' in expression '${token}' of rule '${ruleName}'`
          );
        }

        const [field, operator, rawVal] = match;
        const parsedVal = this.parseValue(rawVal);
        const fullPath = field.startsWith('metadata.') ? field : `metadata.${field}`;

        instructions.push({ opcode: Opcode.LOAD, operand: fullPath });
        instructions.push({ opcode: Opcode.CONST, operand: parsedVal });

        switch (operator.toLowerCase()) {
          case '==':
            instructions.push({ opcode: Opcode.EQ });
            break;
          case '!=':
            instructions.push({ opcode: Opcode.NEQ });
            break;
          case '<':
            instructions.push({ opcode: Opcode.LT });
            break;
          case '<=':
            instructions.push({ opcode: Opcode.LTE });
            break;
          case '>':
            instructions.push({ opcode: Opcode.GT });
            break;
          case '>=':
            instructions.push({ opcode: Opcode.GTE });
            break;
          case 'contains':
            instructions.push({ opcode: Opcode.CONTAINS });
            break;
        }
      }

      if (pendingLogicalOp) {
        instructions.push({ opcode: pendingLogicalOp });
        pendingLogicalOp = null;
      }
    }

    instructions.push({
      opcode: Opcode.ASSERT,
      operand: `Rule '${ruleName}' constraint verified: ${ruleDefinition}`,
    });

    return {
      name: ruleName,
      version,
      instructions,
    };
  }

  private parseValue(val: string): unknown {
    val = val.trim();
    if (val === 'true') return true;
    if (val === 'false') return false;
    if (val === 'null') return null;
    if (!isNaN(Number(val))) return Number(val);
    // Remove surrounding quotes if string
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      return val.slice(1, -1);
    }
    return val;
  }
}

export default RuleCompiler;
