// 免弹窗管理员助手脚本模板与落盘工具，负责防漏防火墙和静默提权拉起代理。
const fs = require('fs');
const path = require('path');

const TASK_NAME = 'FishCrowNest-NetGuard';

const APPLY_PS1 = String.raw`$ErrorActionPreference = 'Stop'
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$cmdPath = Join-Path $dir 'cmd.json'
$statePath = Join-Path $dir 'state.json'
$launchStatePath = Join-Path $dir 'launch-state.json'
if (-not (Test-Path -LiteralPath $cmdPath)) { exit 0 }
$rawCmd = [System.IO.File]::ReadAllText($cmdPath, [System.Text.Encoding]::UTF8).TrimStart([char]0xFEFF)
$cmd = $rawCmd | ConvertFrom-Json
$action = [string]$cmd.action
$reqId = [string]$cmd.reqId

function Write-LaunchState([bool]$ok, [string]$errMsg) {
  $obj = @{
    reqId = $reqId
    ok = $ok
    error = $errMsg
    at = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
  }
  $json = ($obj | ConvertTo-Json -Compress)
  [System.IO.File]::WriteAllText($launchStatePath, $json, [System.Text.UTF8Encoding]::new($false))
}

if ($action -eq 'launch') {
  try {
    $exe = [string]$cmd.exe
    $cwd = [string]$cmd.cwd
    $wantRestart = [bool]$cmd.restart
    if (-not $exe -or -not $exe.ToLower().EndsWith('.exe') -or -not (Test-Path -LiteralPath $exe)) {
      Write-LaunchState $false 'proxy exe not found'
      exit 1
    }
    if (-not $cwd -or -not (Test-Path -LiteralPath $cwd)) {
      $cwd = Split-Path -Parent $exe
    }
    $base = [System.IO.Path]::GetFileNameWithoutExtension($exe)
    if ($wantRestart) {
      $existing = @(Get-Process -Name $base -ErrorAction SilentlyContinue)
      if ($existing.Count -gt 0) {
        foreach ($p in $existing) { try { $p.CloseMainWindow() | Out-Null } catch {} }
        Start-Sleep -Milliseconds 1200
        foreach ($p in @(Get-Process -Name $base -ErrorAction SilentlyContinue)) {
          try { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } catch {}
        }
        Start-Sleep -Milliseconds 500
      }
      if ($cmd.wantTun -ne $null) {
        $boolStr = if ([bool]$cmd.wantTun) { 'true' } else { 'false' }
        $v2Cfg = Join-Path $cwd 'guiConfigs\guiNConfig.json'
        if ($base -ieq 'v2rayN' -and (Test-Path -LiteralPath $v2Cfg)) {
          try {
            $rawV2 = [System.IO.File]::ReadAllText($v2Cfg, [System.Text.Encoding]::UTF8)
            $hasBom = $rawV2.StartsWith([char]0xFEFF)
            $bodyV2 = $rawV2.TrimStart([char]0xFEFF)
            $nextV2 = [System.Text.RegularExpressions.Regex]::Replace($bodyV2, '("EnableTun"\s*:\s*)(true|false)', ('$1' + $boolStr), 1)
            if ($nextV2 -ne $bodyV2) {
              [System.IO.File]::WriteAllText($v2Cfg, $nextV2, [System.Text.UTF8Encoding]::new($hasBom))
            }
          } catch {}
        }
        $clashCfg = [string]$cmd.clashCfgPath
        if ($clashCfg -and (Test-Path -LiteralPath $clashCfg)) {
          try {
            $rawCv = [System.IO.File]::ReadAllText($clashCfg, [System.Text.Encoding]::UTF8)
            $hasBom = $rawCv.StartsWith([char]0xFEFF)
            $bodyCv = $rawCv.TrimStart([char]0xFEFF)
            $reCv = [System.Text.RegularExpressions.Regex]::new('^(enable_tun_mode\s*:\s*)(true|false)\b', [System.Text.RegularExpressions.RegexOptions]::Multiline)
            $nextCv = if ($reCv.IsMatch($bodyCv)) {
              $reCv.Replace($bodyCv, ('$1' + $boolStr), 1)
            } else {
              ($bodyCv.TrimEnd() + [Environment]::NewLine + 'enable_tun_mode: ' + $boolStr + [Environment]::NewLine)
            }
            if ($nextCv -ne $bodyCv) {
              [System.IO.File]::WriteAllText($clashCfg, $nextCv, [System.Text.UTF8Encoding]::new($hasBom))
            }
          } catch {}
        }
      }
    }
    Start-Process -FilePath $exe -WorkingDirectory $cwd
    Write-LaunchState $true ''
    exit 0
  } catch {
    Write-LaunchState $false $_.Exception.Message
    exit 1
  }
}

$mode = if ($cmd.mode -eq 'global') { 'global' } else { 'targeted' }
$isAuto = [bool]$cmd.auto

function Write-State([bool]$blocked, [string]$errMsg) {
  $obj = @{
    reqId = $reqId
    blocked = $blocked
    auto = ($blocked -and $isAuto)
    mode = $mode
    ok = [string]::IsNullOrEmpty($errMsg)
    error = $errMsg
    at = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
  }
  $json = ($obj | ConvertTo-Json -Compress)
  [System.IO.File]::WriteAllText($statePath, $json, [System.Text.UTF8Encoding]::new($false))
}

try {
  $fw = New-Object -ComObject HNetCfg.FwPolicy2
  $oldNames = @($fw.Rules | Where-Object { $_.Grouping -eq 'FishCrowNestGuard' } | ForEach-Object { $_.Name })
  foreach ($n in $oldNames) {
    try { $fw.Rules.Remove($n) } catch {}
  }
  foreach ($prof in @(1, 2, 4)) {
    try { $fw.DefaultOutboundAction($prof) = 1 } catch {}
  }

  if ($action -eq 'unblock') {
    Write-State $false ''
    exit 0
  }
  if ($action -ne 'block') {
    Write-State $false 'invalid action'
    exit 1
  }

  $nonLoop = '1.0.0.0-126.255.255.255,128.0.0.0-223.255.255.255,2000::-3fff:ffff:ffff:ffff:ffff:ffff:ffff:ffff'
  if ($mode -eq 'targeted') {
    $idx = 0
    foreach ($p in @($cmd.targets)) {
      $s = [string]$p
      if ($s -and $s.ToLower().EndsWith('.exe') -and (Test-Path -LiteralPath $s)) {
        $idx++
        $rule = New-Object -ComObject HNetCfg.FWRule
        $rule.Name = "FishCrowNest-Block-$idx"
        $rule.Grouping = 'FishCrowNestGuard'
        $rule.Direction = 2
        $rule.Action = 0
        $rule.ApplicationName = $s
        $rule.RemoteAddresses = $nonLoop
        $rule.Profiles = 0x7FFFFFFF
        $rule.Enabled = $true
        $fw.Rules.Add($rule)
      }
    }
    Write-State $true ''
  } else {
    $idx = 0
    foreach ($p in @($cmd.allowExes)) {
      $s = [string]$p
      if ($s -and $s.ToLower().EndsWith('.exe') -and (Test-Path -LiteralPath $s)) {
        $idx++
        $rule = New-Object -ComObject HNetCfg.FWRule
        $rule.Name = "FishCrowNest-Allow-$idx"
        $rule.Grouping = 'FishCrowNestGuard'
        $rule.Direction = 2
        $rule.Action = 1
        $rule.ApplicationName = $s
        $rule.Profiles = 0x7FFFFFFF
        $rule.Enabled = $true
        $fw.Rules.Add($rule)
      }
    }
    $loopRule = New-Object -ComObject HNetCfg.FWRule
    $loopRule.Name = 'FishCrowNest-Allow-Loopback'
    $loopRule.Grouping = 'FishCrowNestGuard'
    $loopRule.Direction = 2
    $loopRule.Action = 1
    $loopRule.RemoteAddresses = '127.0.0.0/8,::1'
    $loopRule.Profiles = 0x7FFFFFFF
    $loopRule.Enabled = $true
    $fw.Rules.Add($loopRule)
    foreach ($prof in @(1, 2, 4)) {
      $fw.DefaultOutboundAction($prof) = 0
    }
    Write-State $true ''
  }
} catch {
  Write-State $false $_.Exception.Message
  exit 1
}
`;

function ensureGuardFiles(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const applyPath = path.join(dir, 'apply.ps1');
  fs.writeFileSync(applyPath, '\uFEFF' + APPLY_PS1, 'utf8');
  const recoverCmd = path.join(dir, 'recover-net.cmd');
  const cmdText = `@echo off\r\npowershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process powershell -Verb RunAs -ArgumentList '-NoProfile -ExecutionPolicy Bypass -Command \\"Get-NetFirewallRule -Group FishCrowNestGuard -ErrorAction SilentlyContinue | Remove-NetFirewallRule; Set-NetFirewallProfile -Profile Domain,Public,Private -DefaultOutboundAction Allow\\"'"\r\n`;
  try { fs.writeFileSync(recoverCmd, cmdText, 'utf8'); } catch {}
  return applyPath;
}

function writeInstallScript(dir, applyPath, user) {
  const installPath = path.join(dir, 'install.ps1');
  const installPs1 = `$ErrorActionPreference = 'Stop'
$act = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument '-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "${applyPath}"'
$pri = New-ScheduledTaskPrincipal -UserId '${String(user || '').replace(/'/g, "''")}' -LogonType Interactive -RunLevel Highest
$set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances Queue -ExecutionTimeLimit (New-TimeSpan -Minutes 5)
Register-ScheduledTask -TaskName '${TASK_NAME}' -Action $act -Principal $pri -Settings $set -Force | Out-Null
`;
  fs.writeFileSync(installPath, '\uFEFF' + installPs1, 'utf8');
  return installPath;
}

module.exports = { TASK_NAME, APPLY_PS1, ensureGuardFiles, writeInstallScript };
