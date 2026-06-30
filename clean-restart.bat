@echo off
cd /d "%~dp0"
echo Stopping any running Next.js servers...
taskkill /f /im node.exe 2>nul
timeout /t 2 /nobreak >nul

echo Deleting .next cache...
rmdir /s /q .next 2>nul

echo Starting fresh dev server...
echo Open http://localhost:3000 in your browser
echo.
npm run dev
pause
