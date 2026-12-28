@echo off
title go PAGEZ / goadz Local Dev Server
echo ======================================================
echo    Starting go PAGEZ / goadz Web Platform...
echo ======================================================
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"
pause
