@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0Start_SuViet_AuLac.ps1"
if errorlevel 1 pause

