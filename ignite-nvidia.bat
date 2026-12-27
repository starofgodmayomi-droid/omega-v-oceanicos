@echo off
setlocal
title AVRØ HOUSE × Ω∞v OCEANICOS — NVIDIA Local Ignition
cd /d "%~dp0"

echo AVRØ HOUSE × OCEANICOS — NVIDIA local ignition

set "OLLAMA_FLASH_ATTENTION=1"
set "OLLAMA_KV_CACHE_TYPE=q8_0"
set "OLLAMA_KEEP_ALIVE=30m"
set "OLLAMA_MAX_LOADED_MODELS=1"
set "OLLAMA_HOST=127.0.0.1:11434"
set "OMEGA_LLM_PROVIDER=ollama"
set "OMEGA_LLM_BASE_URL=http://127.0.0.1:11434/v1"
if not defined OMEGA_LLM_MODEL set "OMEGA_LLM_MODEL=qwen2.5-coder:7b"
set "OMEGA_EMBEDDING_MODEL=nomic-embed-text"
set "FLIP_SWITCH=false"

where nvidia-smi >nul 2>&1
if errorlevel 1 (
  set "CUDA_VISIBLE_DEVICES="
  set "NVIDIA_VISIBLE_DEVICES="
) else (
  nvidia-smi --query-gpu=name,memory.total,memory.free,driver_version --format=csv,noheader
  set "CUDA_VISIBLE_DEVICES=0"
  set "NVIDIA_VISIBLE_DEVICES=all"
)

node "%~dp0scripts\ollama-gpu-preflight.mjs"
if errorlevel 1 exit /b %ERRORLEVEL%

where ollama >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
  echo UNKNOWN: Ollama unavailable
  exit /b 1
)

powershell -NoProfile -Command "$c=Get-NetTCPConnection -State Listen -LocalPort 11434 -ErrorAction SilentlyContinue; if(-not $c){ exit 1 }"
if %ERRORLEVEL% NEQ 0 (
  start "Ollama Brain :11434" /b cmd /c "ollama serve"
  set "OLLAMA_STARTED_BY_LAUNCHER=true"
  timeout /t 3 /nobreak >nul
) else (
  set "OLLAMA_STARTED_BY_LAUNCHER=false"
)

curl.exe --fail --silent --show-error --max-time 5 http://127.0.0.1:11434/api/tags >nul
if %ERRORLEVEL% NEQ 0 (
  echo UNKNOWN: Ollama did not become ready
  exit /b 1
)

if "%OLLAMA_STARTED_BY_LAUNCHER%"=="false" echo WARNING: Reusing Ollama; launcher environment settings are not applied to an existing daemon.

call pnpm dev:house --detach
if %ERRORLEVEL% NEQ 0 (
  echo UNKNOWN: detached House startup failed
  exit /b 1
)

curl.exe --fail --silent --show-error --max-time 5 http://127.0.0.1:5000/v1/house/body >nul
if %ERRORLEVEL% NEQ 0 (
  echo UNKNOWN: /v1/house/body did not become ready
  exit /b 1
)

echo LOCAL HOUSE BODY ENDPOINT RESPONDED
