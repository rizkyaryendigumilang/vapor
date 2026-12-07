@echo off
title Uninstalling Vapor Launcher...
echo ========================================================
echo               Uninstall Vapor Launcher
echo ========================================================
echo.

set "TARGET_DIR=%LOCALAPPDATA%\VaporLauncher"
echo Removing shortcuts...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$desktop = [Environment]::GetFolderPath('Desktop'); " ^
  "Remove-Item -Path \"$desktop\Vapor Launcher.lnk\" -Force -ErrorAction SilentlyContinue; " ^
  "$programs = [Environment]::GetFolderPath('Programs'); " ^
  "Remove-Item -Path \"$programs\Vapor Launcher.lnk\" -Force -ErrorAction SilentlyContinue;"

echo Removing application files...
if exist "%TARGET_DIR%" (
  rmdir /S /Q "%TARGET_DIR%"
)

echo.
echo ========================================================
echo  Vapor Launcher has been successfully removed.
echo ========================================================
echo.
pause
