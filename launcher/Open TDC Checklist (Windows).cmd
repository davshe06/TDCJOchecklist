@echo off
rem  TDC Job Order Checklist — Windows launcher
rem
rem  Opens the checklist in a chrome-less app window: no tabs, no address
rem  bar, its own taskbar icon. It uses the Edge or Chrome already on the
rem  machine, so nothing is installed.
rem
rem  Keep this file in the same folder as tdc-job-order-checklist.html.

setlocal enabledelayedexpansion

set "PAGE=%~dp0tdc-job-order-checklist.html"

if not exist "%PAGE%" (
  echo.
  echo   Could not find tdc-job-order-checklist.html next to this launcher.
  echo   Keep both files together in the same folder, then try again.
  echo.
  pause
  exit /b 1
)

rem file:// URLs want forward slashes
set "URL=file:///!PAGE:\=/!"

rem Find Edge, then Chrome. Sequential `if exist` rather than a `for` list:
rem %ProgramFiles(x86)% contains parentheses, which break a parenthesised
rem for-block in cmd.exe in ways that fail silently.
set "BROWSER="
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined BROWSER if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not defined BROWSER if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set "BROWSER=%LocalAppData%\Google\Chrome\Application\chrome.exe"

if not defined BROWSER (
  rem No Edge or Chrome found — open it normally rather than failing.
  start "" "%PAGE%"
  exit /b 0
)

start "" "%BROWSER%" --app="%URL%" --window-size=1440,950
exit /b 0
