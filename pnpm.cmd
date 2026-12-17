@echo off
setlocal
set "PNPM_BIN="
if defined APPDATA if exist "%APPDATA%\npm\pnpm.cmd" set "PNPM_BIN=%APPDATA%\npm\pnpm.cmd"
if not defined PNPM_BIN if defined LOCALAPPDATA if exist "%LOCALAPPDATA%\pnpm\pnpm.cmd" set "PNPM_BIN=%LOCALAPPDATA%\pnpm\pnpm.cmd"
if not defined PNPM_BIN if defined ProgramFiles if exist "%ProgramFiles%\nodejs\pnpm.cmd" set "PNPM_BIN=%ProgramFiles%\nodejs\pnpm.cmd"
if not defined PNPM_BIN (
  for /f "usebackq delims=" %%i in (`where.exe pnpm.cmd 2^>nul`) do (
    if /i not "%%~fi"=="%~f0" (
      set "PNPM_BIN=%%~fi"
      goto :run
    )
  )
)
:run
if not defined PNPM_BIN (
  >&2 echo pnpm.cmd not found outside "%~f0"
  exit /b 127
)
call "%PNPM_BIN%" %*
exit /b %ERRORLEVEL%
