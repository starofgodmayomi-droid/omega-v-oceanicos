@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"
set UP=0

call :probe 8088 /tensor/4 "Ψ companion"
call :probe 5000 /mesh "Θ spine"
call :probe 11434 /api/tags "Ψ ollama"
call :probe 3000 / "Ω mirror"

set LAW=
node --input-type=module -e "import { expectedChecksum } from './ONE_FILE_OS.js'; process.stdout.write(expectedChecksum(4)===1536?'1536':'BAD')" > "%TEMP%\glober-law.txt"
set /p LAW=<"%TEMP%\glober-law.txt"
if "!LAW!"=="1536" (
  echo UP   law Σ checksum 1536
  set /a UP+=1
) else (
  echo DOWN law Σ checksum
)

echo CHECKS !UP!/5
if "!UP!"=="5" (
  echo ENTITY: FULL_LISTEN
) else (
  echo ENTITY: PARTIAL_SYNC
)
echo TOTAL_SYNC=false
exit /b 0

:probe
set CODE=
curl -s -o NUL -w "%%{http_code}" --max-time 2 "http://127.0.0.1:%~1%~2" > "%TEMP%\glober-port.txt"
set /p CODE=<"%TEMP%\glober-port.txt"
if "!CODE!"=="200" (
  echo UP   :%~1%~2  %~3
  set /a UP+=1
) else (
  echo DOWN :%~1%~2  %~3  http=!CODE!
)
exit /b 0
