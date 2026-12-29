@echo off
setlocal
node "%~dp0cloud-build.cjs" %*
set "result=%ERRORLEVEL%"
if "%~1"=="" pause
exit /b %result%
