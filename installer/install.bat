@echo off
title Installing Vapor Launcher...
echo ========================================================
echo               Vapor Launcher Setup
echo     Ultra-Lightweight Steam Launcher for PC Games
echo ========================================================
echo.

set "TARGET_DIR=%LOCALAPPDATA%\VaporLauncher"
echo [1/3] Creating installation directory at %TARGET_DIR%...
if not exist "%TARGET_DIR%" mkdir "%TARGET_DIR%"

echo [2/3] Copying application files...
copy /Y "%~dp0..\dist\Vapor-Launcher-Win64\Vapor.exe" "%TARGET_DIR%\Vapor.exe" >nul
copy /Y "%~dp0..\dist\Vapor-Launcher-Win64\resources.neu" "%TARGET_DIR%\resources.neu" >nul

echo [3/3] Creating Desktop and Start Menu shortcuts...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ws = New-Object -ComObject WScript.Shell; " ^
  "$desktop = [Environment]::GetFolderPath('Desktop'); " ^
  "$shortcut = $ws.CreateShortcut(\"$desktop\Vapor Launcher.lnk\"); " ^
  "$shortcut.TargetPath = '%TARGET_DIR%\Vapor.exe'; " ^
  "$shortcut.WorkingDirectory = '%TARGET_DIR%'; " ^
  "$shortcut.Description = 'Vapor - Steam Style Game Launcher'; " ^
  "$shortcut.Save(); " ^
  "$programs = [Environment]::GetFolderPath('Programs'); " ^
  "$startShortcut = $ws.CreateShortcut(\"$programs\Vapor Launcher.lnk\"); " ^
  "$startShortcut.TargetPath = '%TARGET_DIR%\Vapor.exe'; " ^
  "$startShortcut.WorkingDirectory = '%TARGET_DIR%'; " ^
  "$startShortcut.Save();"

echo.
echo ========================================================
echo  Installation complete! 
echo  Shortcut created on your Desktop: "Vapor Launcher"
echo ========================================================
echo.
pause
