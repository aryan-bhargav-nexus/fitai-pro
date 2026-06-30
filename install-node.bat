@echo off
echo Installing Node.js v24.18.0 LTS from Downloads...
msiexec /i "%USERPROFILE%\Downloads\node-v24.18.0-x64.msi" /passive /norestart
echo.
echo Verifying installation...
node --version
npm --version
echo.
echo Node.js is ready. Run start-dev.bat to launch the server.
pause
