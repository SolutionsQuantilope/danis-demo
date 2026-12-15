# Connects the Danis site to a Telegram bot. Run from the project folder:
#   powershell -ExecutionPolicy Bypass -File tools/setup-telegram.ps1
# The token is typed hidden, never written to disk, and only sent to Telegram and to Cloudflare (as a Pages secret).
$ErrorActionPreference = 'Stop'
$secure = Read-Host 'Bot token from @BotFather (typing is hidden)' -AsSecureString
$token = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
$api = "https://api.telegram.org/bot$token"
$me = Invoke-RestMethod "$api/getMe"
Write-Host "Bot found: @$($me.result.username)"
Write-Host "Now open https://t.me/$($me.result.username) in Telegram and send it any message (or add it to your team group and write /start there)."
$chat = $null
for ($i = 0; $i -lt 40 -and -not $chat; $i++) {
  $u = Invoke-RestMethod "$api/getUpdates"
  $msgs = @($u.result | Where-Object { $_.message -or $_.my_chat_member } )
  if ($msgs.Count) {
    $last = $msgs[-1]
    $chat = if ($last.message) { $last.message.chat } else { $last.my_chat_member.chat }
  } else { Start-Sleep -Seconds 3 }
}
if (-not $chat) { throw 'No message received from Telegram within 2 minutes. Run the script again after messaging the bot.' }
Write-Host "Chat found: $($chat.id) ($($chat.title)$($chat.first_name))"
Invoke-RestMethod "$api/sendMessage" -Method Post -ContentType 'application/json' -Body (@{ chat_id = $chat.id; text = 'Danis connected: new orders will arrive here.' } | ConvertTo-Json) | Out-Null
Write-Host 'Test message sent.'
$token | npx wrangler pages secret put TELEGRAM_BOT_TOKEN --project-name danis
"$($chat.id)" | npx wrangler pages secret put TELEGRAM_CHAT_ID --project-name danis
npm run deploy
Write-Host 'Done. Place a test order on the site to check the notification.'
