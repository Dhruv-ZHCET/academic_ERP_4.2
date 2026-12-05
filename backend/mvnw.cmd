@echo off
where mvn >nul 2>nul
if %ERRORLEVEL% EQU 0 (
  mvn %*
  exit /b %ERRORLEVEL%
)
echo Maven 3.9+ is required on Windows. Install Maven or use IntelliJ IDEA's Maven runner.
exit /b 1
