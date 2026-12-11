@echo off
cd /d "%~dp0"
echo.
echo CampusFlow 2.4 - Conflict Alerts, Import Previews, Personal To-Do
echo This folder should contain package.json and src\app.
echo.
if not exist package.json (
  echo ERROR: package.json not found. Extract the complete ZIP first.
  pause
  exit /b 1
)
if not exist node_modules\tesseract.js\package.json (
  echo Installing Angular, authentication and screenshot OCR packages...
  call npm install
  if errorlevel 1 (
    echo ERROR: npm installation failed.
    pause
    exit /b 1
  )
)
echo Starting local API in a separate window on port 4310...
start "CampusFlow Local API" /D "%~dp0" cmd /k npm run api
echo.
echo Opening CampusFlow student login on http://localhost:4300
call npm start
if errorlevel 1 echo Try stopping an existing process on port 4300 before starting again.
pause
