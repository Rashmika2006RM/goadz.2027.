# go PAGEZ / goadz Local Development Server & Persistent JSON Database API
# Zero-dependency, native PowerShell HTTP server with UTF-8 & REST API support
param (
    [int]$Port = 5000
)

$BaseDir = $PSScriptRoot
$DataDir = Join-Path $BaseDir "data"
$DbPath  = Join-Path $DataDir "database.json"

if (-not (Test-Path $DataDir)) {
    New-Item -ItemType Directory -Path $DataDir -Force | Out-Null
}

$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

$MimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".htm"  = "text/html; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".png"  = "image/png"
    ".jpg"  = "image/jpeg"
    ".jpeg" = "image/jpeg"
    ".gif"  = "image/gif"
    ".svg"  = "image/svg+xml"
    ".ico"  = "image/x-icon"
    ".webp" = "image/webp"
    ".woff" = "font/woff"
    ".woff2"= "font/woff2"
    ".ttf"  = "font/ttf"
    ".eot"  = "application/vnd.ms-fontobject"
    ".otf"  = "font/otf"
    ".txt"  = "text/plain; charset=utf-8"
}

function Initialize-Database {
    if (Test-Path $DbPath) { return }

    $seed = [ordered]@{
        users = @(
            [ordered]@{
                id = 1
                name = "Admin"
                username = "admin"
                email = "admin@gopagez.lk"
                password = "12345"
                phone = "0771234567"
                role = "Admin"
                accountType = "business"
                companyName = "go PAGEZ Admin Office"
                location = "Colombo"
                createdAt = (Get-Date).ToString("o")
            },
            [ordered]@{
                id = 2
                name = "Kasun Perera"
                username = "kasun"
                email = "seller@gopagez.lk"
                password = "123456"
                phone = "0777654321"
                role = "Advertiser"
                accountType = "business"
                companyName = "Premier Auto Trading"
                location = "Colombo"
                createdAt = (Get-Date).ToString("o")
            },
            [ordered]@{
                id = 3
                name = "John Doe"
                username = "johndoe"
                email = "john@example.com"
                password = "123456"
                phone = "0711122334"
                role = "Member"
                accountType = "personal"
                companyName = ""
                location = "Kandy"
                createdAt = (Get-Date).ToString("o")
            }
        )
        ads = @(
            [ordered]@{
                id = "ad_101"
                adNumber = "AD-1001"
                title = "Toyota Prius 2018 Safety Sense"
                category = "Cars & Vehicles"
                categoryKey = "cars"
                subcategory = "Cars"
                price = "Rs. 8,500,000"
                condition = "Used"
                contact = "0771234567"
                sellerName = "Kasun Perera"
                sellerPhone = "0771234567"
                sellerEmail = "seller@gopagez.lk"
                sellerWhatsapp = "0771234567"
                ownerId = 2
                ownerUsername = "kasun"
                description = "Excellent condition Prius 2018 Safety Sense, low mileage, single owner."
                image = "https://images.unsplash.com/photo-1619682817481-e994891cd1f5?auto=format&fit=crop&w=600&q=80"
                images = @("https://images.unsplash.com/photo-1619682817481-e994891cd1f5?auto=format&fit=crop&w=600&q=80")
                status = "Approved"
                district = "Colombo"
                city = "Colombo 03"
                location = "Colombo 03, Colombo"
                postedTime = "2 hours ago"
                featured = $true
                package = "featured"
                views = 0
            },
            [ordered]@{
                id = "ad_102"
                adNumber = "AD-1002"
                title = "iPhone 15 Pro Max 256GB Natural Titanium"
                category = "Mobile Phones"
                categoryKey = "mobile"
                subcategory = "Mobile Phones"
                price = "Rs. 345,000"
                condition = "Brand New"
                contact = "0777654321"
                sellerName = "Kasun Perera"
                sellerPhone = "0777654321"
                sellerEmail = "seller@gopagez.lk"
                sellerWhatsapp = "0777654321"
                ownerId = 2
                ownerUsername = "kasun"
                description = "Brand new condition, full set with box, original apple care warranty remaining."
                image = "https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=600&q=80"
                images = @("https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=600&q=80")
                status = "Approved"
                district = "Kandy"
                city = "Peradeniya"
                location = "Peradeniya, Kandy"
                postedTime = "5 hours ago"
                featured = $true
                package = "featured"
                views = 0
            },
            [ordered]@{
                id = "ad_103"
                adNumber = "AD-1003"
                title = "Luxury 3BR Apartment in Rajagiriya"
                category = "Property"
                categoryKey = "property"
                subcategory = "Apartments For Sale"
                price = "Rs. 42,000,000"
                condition = "Brand New"
                contact = "0711122334"
                sellerName = "John Doe"
                sellerPhone = "0711122334"
                sellerEmail = "john@example.com"
                sellerWhatsapp = "0711122334"
                ownerId = 3
                ownerUsername = "johndoe"
                description = "Fully furnished luxury apartment, 3 bedrooms, swimming pool, gym access, 24/7 security."
                image = "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80"
                images = @("https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80")
                status = "Approved"
                district = "Colombo"
                city = "Rajagiriya"
                location = "Rajagiriya, Colombo"
                postedTime = "1 day ago"
                featured = $true
                package = "featured"
                views = 0
            },
            [ordered]@{
                id = "ad_104"
                adNumber = "AD-1004"
                title = "MacBook Air M2 8GB / 256GB Space Gray"
                category = "Electronics"
                categoryKey = "electronics"
                subcategory = "Laptops & Computers"
                price = "Rs. 280,000"
                condition = "Used"
                contact = "0755556666"
                sellerName = "John Doe"
                sellerPhone = "0755556666"
                sellerEmail = "john@example.com"
                sellerWhatsapp = "0755556666"
                ownerId = 3
                ownerUsername = "johndoe"
                description = "Space gray MacBook Air with Apple M2 chip. Barely used, battery health 100%."
                image = "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=600&q=80"
                images = @("https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=600&q=80")
                status = "Approved"
                district = "Gampaha"
                city = "Negombo"
                location = "Negombo, Gampaha"
                postedTime = "1 day ago"
                featured = $true
                package = "featured"
                views = 0
            }
        )
        nextAdNumber = 1005
        locations = @(
            [ordered]@{ district = "Colombo"; cities = @("Colombo 01", "Colombo 03", "Nugegoda", "Dehiwala", "Maharagama", "Rajagiriya", "Battaramulla", "Kotte", "Moratuwa", "Mount Lavinia") },
            [ordered]@{ district = "Gampaha"; cities = @("Gampaha", "Negombo", "Kadawatha", "Kelaniya", "Wattala", "Ja-Ela", "Minuwangoda") },
            [ordered]@{ district = "Kandy"; cities = @("Kandy", "Peradeniya", "Katugastota", "Gampola", "Kundasale") },
            [ordered]@{ district = "Galle"; cities = @("Galle", "Hikkaduwa", "Ambalangoda", "Unawatuna", "Elpitiya") },
            [ordered]@{ district = "Kurunegala"; cities = @("Kurunegala", "Kuliyapitiya", "Narammala", "Pannala", "Wariyapola") },
            [ordered]@{ district = "Kalutara"; cities = @("Kalutara", "Panadura", "Horana", "Beruwala", "Aluthgama") },
            [ordered]@{ district = "Matara"; cities = @("Matara", "Weligama", "Akuressa", "Dikwella") },
            [ordered]@{ district = "Anuradhapura"; cities = @("Anuradhapura", "Kekirawa", "Thambuttegama") },
            [ordered]@{ district = "Jaffna"; cities = @("Jaffna", "Chavakachcheri", "Nallur", "Point Pedro") },
            [ordered]@{ district = "Ratnapura"; cities = @("Ratnapura", "Embilipitiya", "Balangoda", "Pelmadulla") }
        )
        categories = @(
            [ordered]@{ key = "cars"; name = "Cars & Vehicles"; icon = "fa-solid fa-car"; color = "#2563eb"; subcategories = @("Cars", "Motorbikes & Scooters", "Vans & Three-Wheelers", "Busses & Heavy Vehicles", "Auto Parts & Accessories", "Boats & Watercraft") },
            [ordered]@{ key = "property"; name = "Property"; icon = "fa-solid fa-house"; color = "#16a34a"; subcategories = @("Land For Sale", "Houses For Sale", "Apartments For Sale", "Houses For Rent", "Commercial Property", "Short Term & Holiday Lets") },
            [ordered]@{ key = "electronics"; name = "Electronics"; icon = "fa-solid fa-laptop"; color = "#0284c7"; subcategories = @("Laptops & Computers", "TVs, Audio & Video", "Cameras & Camcorders", "Home & Kitchen Appliances", "Video Games & Consoles", "Computer Accessories") },
            [ordered]@{ key = "mobile"; name = "Mobile Phones"; icon = "fa-solid fa-mobile-screen-button"; color = "#d97706"; subcategories = @("Mobile Phones", "Tablets", "Smartwatches & Fitness Trackers", "Mobile Accessories", "VIP Phone Numbers & SIMs") },
            [ordered]@{ key = "jobs"; name = "Jobs"; icon = "fa-solid fa-briefcase"; color = "#dc2626"; subcategories = @("IT & Software Development", "Sales & Telemarketing", "Driver & Transport", "Accounting & Finance", "Hotel & Tourism", "Cleaning & Domestic Work") },
            [ordered]@{ key = "fashion"; name = "Fashion"; icon = "fa-solid fa-shirt"; color = "#64748b"; subcategories = @("Clothing & Apparel", "Shoes & Footwear", "Watches & Accessories", "Jewelry & Cosmetics", "Bags & Luggage") },
            [ordered]@{ key = "pets"; name = "Pets"; icon = "fa-solid fa-paw"; color = "#059669"; subcategories = @("Dogs & Puppies", "Cats & Kittens", "Birds", "Fish & Aquariums", "Pet Food & Accessories") },
            [ordered]@{ key = "services"; name = "Services"; icon = "fa-solid fa-screwdriver-wrench"; color = "#7c3aed"; subcategories = @("Home Services", "Domestic Help", "Vehicle Services", "Education & Classes", "Event Services", "Financial Services") },
            [ordered]@{ key = "home"; name = "Home & Living"; icon = "fa-solid fa-couch"; color = "#ea580c"; subcategories = @("Furniture", "Kitchen & Dining", "Home Decor", "Garden & Outdoor", "Lighting") }
        )
        banners = @()
        bookings = @()
        reports = @()
        siteCustomConfig = [ordered]@{
            siteName = "go PAGEZ"
            siteTagline = "Sri Lanka's #1 Classifieds Marketplace"
            primaryColor = "#FA7B17"
            accentColor = "#1E4BB8"
            heroGradStart = "#0f172a"
            heroGradMid = "#1e3a8a"
            heroGradEnd = "#fa7b17"
            heroHighlightColor = "#fb923c"
            navBgColor = ""
            pageBgColor = ""
            footerBgColor = "#0f172a"
            logoUrl = "images/logo.png"
            logoHeight = 40
            heroBgType = "gradient"
            heroBgImage = ""
            heroBgSolidColor = "#0f172a"
            heroBadgeText = "Sri Lanka's #1 Online Marketplace"
            heroHeadline = "Buy, Sell & Find Anything"
            heroHighlight = "Near You"
            heroSubtitle = "Discover thousands of verified listings in vehicles, property, electronics and more on go PAGEZ."
            searchPlaceholder = "What are you looking for?"
            searchLocationPlaceholder = "City or District..."
            searchBtnText = "Search"
            stat1Num = "120K+"
            stat1Lbl = "Active Listings"
            stat2Num = "45K+"
            stat2Lbl = "Happy Sellers"
            stat3Num = "9"
            stat3Lbl = "Categories"
            stat4Num = "100%"
            stat4Lbl = "Free to Post"
            footerAbout = "Sri Lanka's premier online classifieds marketplace. Buy, sell, or rent vehicles, property, mobiles, electronics & more with go PAGEZ."
            footerContactHeading = "Contact & Support"
            contactPhone = "+94 77 123 4567"
            contactWhatsapp = "+94 77 123 4567"
            contactEmail = "support@gopagez.lk"
            contactAddress = "124 Galle Road, Colombo 03, Sri Lanka"
            workingHours = "Mon - Sat: 8:30 AM - 6:00 PM"
            footerCopyright = "© 2026 go PAGEZ. All rights reserved."
            socialFb = "#"
            socialTwitter = "#"
            socialInsta = "#"
            socialYt = "#"
            enableFloatingWa = $true
            maintenanceMode = $false
            adApprovalPolicy = "auto"
            smtpHost = ""
            smtpPort = 587
            smtpUser = ""
            smtpPass = ""
            smtpFrom = "noreply@gopagez.lk"
            smtpEnableSsl = $true
        }
        passwordResets = @()
    }

    $json = $seed | ConvertTo-Json -Depth 12
    [System.IO.File]::WriteAllText($DbPath, $json, $Utf8NoBom)
}

function Read-Database {
    Initialize-Database
    $raw = [System.IO.File]::ReadAllText($DbPath, $Utf8NoBom)
    $db = $raw | ConvertFrom-Json
    if (-not $db.users)          { $db | Add-Member -NotePropertyName users -NotePropertyValue @() -Force }
    if (-not $db.ads)            { $db | Add-Member -NotePropertyName ads -NotePropertyValue @() -Force }
    if (-not $db.categories)     { $db | Add-Member -NotePropertyName categories -NotePropertyValue @() -Force }
    if (-not $db.banners)        { $db | Add-Member -NotePropertyName banners -NotePropertyValue @() -Force }
    if (-not $db.bookings)       { $db | Add-Member -NotePropertyName bookings -NotePropertyValue @() -Force }
    if (-not $db.reports)        { $db | Add-Member -NotePropertyName reports -NotePropertyValue @() -Force }
    if (-not $db.passwordResets) { $db | Add-Member -NotePropertyName passwordResets -NotePropertyValue @() -Force }
    if (-not $db.locations) {
        $defaultLocs = @(
            [ordered]@{ district = "Colombo"; cities = @("Colombo 01", "Colombo 03", "Nugegoda", "Dehiwala", "Maharagama", "Rajagiriya", "Battaramulla", "Kotte", "Moratuwa", "Mount Lavinia") },
            [ordered]@{ district = "Gampaha"; cities = @("Gampaha", "Negombo", "Kadawatha", "Kelaniya", "Wattala", "Ja-Ela", "Minuwangoda") },
            [ordered]@{ district = "Kandy"; cities = @("Kandy", "Peradeniya", "Katugastota", "Gampola", "Kundasale") },
            [ordered]@{ district = "Galle"; cities = @("Galle", "Hikkaduwa", "Ambalangoda", "Unawatuna", "Elpitiya") },
            [ordered]@{ district = "Kurunegala"; cities = @("Kurunegala", "Kuliyapitiya", "Narammala", "Pannala", "Wariyapola") },
            [ordered]@{ district = "Kalutara"; cities = @("Kalutara", "Panadura", "Horana", "Beruwala", "Aluthgama") },
            [ordered]@{ district = "Matara"; cities = @("Matara", "Weligama", "Akuressa", "Dikwella") },
            [ordered]@{ district = "Anuradhapura"; cities = @("Anuradhapura", "Kekirawa", "Thambuttegama") },
            [ordered]@{ district = "Jaffna"; cities = @("Jaffna", "Chavakachcheri", "Nallur", "Point Pedro") },
            [ordered]@{ district = "Ratnapura"; cities = @("Ratnapura", "Embilipitiya", "Balangoda", "Pelmadulla") }
        )
        $db | Add-Member -NotePropertyName locations -NotePropertyValue $defaultLocs -Force
    }
    if (-not $db.nextAdNumber) {
        $maxNum = 1000
        foreach ($a in @($db.ads)) {
            if ($a.adNumber -and $a.adNumber.ToString() -match "(\d+)$") {
                $n = [int]$Matches[1]
                if ($n -gt $maxNum) { $maxNum = $n }
            }
        }
        $db | Add-Member -NotePropertyName nextAdNumber -NotePropertyValue ($maxNum + 1) -Force
    }
    return $db
}

function Send-OtpEmail($cfg, [string]$toEmail, [string]$recipientName, [string]$otpCode) {
    $siteName = if ($cfg -and $cfg.siteName) { $cfg.siteName } else { "go PAGEZ" }
    $subject = "$siteName - Password Reset OTP Code: $otpCode"
    $body = "Hello $recipientName,`r`n`r`nYour password reset verification code (OTP) is: $otpCode`r`nThis code will expire in 10 minutes.`r`n`r`nIf you did not request a password reset, please ignore this email.`r`n`r`nRegards,`r`n$siteName"

    $logPath = Join-Path $DataDir "mail_outbox.log"
    $logEntry = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] TO: $toEmail | SUBJECT: $subject | OTP: $otpCode`r`n"
    [System.IO.File]::AppendAllText($logPath, $logEntry, $Utf8NoBom)

    if ($cfg -and -not [string]::IsNullOrWhiteSpace($cfg.smtpHost) -and -not [string]::IsNullOrWhiteSpace($cfg.smtpUser)) {
        try {
            $port = if ($cfg.smtpPort) { [int]$cfg.smtpPort } else { 587 }
            $fromAddr = if (-not [string]::IsNullOrWhiteSpace($cfg.smtpFrom)) { $cfg.smtpFrom } else { $cfg.smtpUser }
            $msg = New-Object System.Net.Mail.MailMessage($fromAddr, $toEmail, $subject, $body)
            $smtp = New-Object System.Net.Mail.SmtpClient($cfg.smtpHost, $port)
            $smtp.EnableSsl = if ($null -ne $cfg.smtpEnableSsl) { [bool]$cfg.smtpEnableSsl } else { $true }
            $smtp.Credentials = New-Object System.Net.NetworkCredential($cfg.smtpUser, ($cfg.smtpPass -as [string]))
            $smtp.Timeout = 10000
            $smtp.Send($msg)
            $msg.Dispose()
            $smtp.Dispose()
            return @{ sentVia = "smtp"; error = $null }
        } catch {
            return @{ sentVia = "outbox"; error = $_.Exception.Message }
        }
    }
    return @{ sentVia = "outbox"; error = $null }
}

function Save-Database($db) {
    $json = $db | ConvertTo-Json -Depth 12
    [System.IO.File]::WriteAllText($DbPath, $json, $Utf8NoBom)
}

function ConvertTo-SafeUser($u) {
    return [ordered]@{
        id              = $u.id
        name            = $u.name
        username        = $u.username
        email           = $u.email
        phone           = $u.phone
        location        = $u.location
        role            = $u.role
        accountType     = $u.accountType
        companyName     = $u.companyName
        businessCategory = $u.businessCategory
        taxRegNo        = $u.taxRegNo
        website         = $u.website
        businessAddress = $u.businessAddress
        businessBio     = $u.businessBio
        avatar          = $u.avatar
        createdAt       = $u.createdAt
    }
}

function Send-Response($stream, [int]$statusCode, [string]$statusText, [string]$contentType, [byte[]]$bodyBytes) {
    $header = "HTTP/1.1 $statusCode $statusText`r`nContent-Type: $contentType`r`nContent-Length: $($bodyBytes.Length)`r`nAccess-Control-Allow-Origin: *`r`nAccess-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS`r`nAccess-Control-Allow-Headers: Content-Type, Authorization`r`nCache-Control: no-store`r`nConnection: close`r`n`r`n"
    $hBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
    $stream.Write($hBytes, 0, $hBytes.Length)
    if ($bodyBytes.Length -gt 0) {
        $stream.Write($bodyBytes, 0, $bodyBytes.Length)
    }
}

function Send-Json($stream, [int]$statusCode, [string]$statusText, $obj) {
    $json = $obj | ConvertTo-Json -Depth 12
    $bytes = $Utf8NoBom.GetBytes($json)
    Send-Response $stream $statusCode $statusText "application/json; charset=utf-8" $bytes
}

function Parse-QueryString([string]$query) {
    $result = @{}
    if ([string]::IsNullOrWhiteSpace($query)) { return $result }
    foreach ($pair in $query.TrimStart('?').Split('&')) {
        if ([string]::IsNullOrWhiteSpace($pair)) { continue }
        $kv = $pair.Split('=', 2)
        $k = [System.Uri]::UnescapeDataString($kv[0].Replace('+', ' '))
        $v = if ($kv.Length -gt 1) { [System.Uri]::UnescapeDataString($kv[1].Replace('+', ' ')) } else { "" }
        $result[$k] = $v
    }
    return $result
}

function Read-HttpRequest($stream) {
    $buffer = New-Object byte[] 4096
    $ms = New-Object System.IO.MemoryStream
    $headerEndIndex = -1

    while ($true) {
        $read = $stream.Read($buffer, 0, $buffer.Length)
        if ($read -le 0) { break }
        $ms.Write($buffer, 0, $read)
        $arr = $ms.ToArray()
        for ($i = 0; $i -le $arr.Length - 4; $i++) {
            if ($arr[$i] -eq 13 -and $arr[$i+1] -eq 10 -and $arr[$i+2] -eq 13 -and $arr[$i+3] -eq 10) {
                $headerEndIndex = $i
                break
            }
        }
        if ($headerEndIndex -ge 0) { break }
        if ($ms.Length -gt 1048576) { break }
    }

    if ($headerEndIndex -lt 0) { return $null }

    $allBytes = $ms.ToArray()
    $headerText = [System.Text.Encoding]::ASCII.GetString($allBytes, 0, $headerEndIndex)
    $lines = $headerText -split "`r`n"
    if ($lines.Length -eq 0) { return $null }

    $tokens = $lines[0].Split(' ')
    $method = $tokens[0].ToUpper()
    $rawTarget = if ($tokens.Length -gt 1) { $tokens[1] } else { "/" }

    $contentLength = 0
    for ($i = 1; $i -lt $lines.Length; $i++) {
        $colon = $lines[$i].IndexOf(':')
        if ($colon -gt 0) {
            $hName = $lines[$i].Substring(0, $colon).Trim().ToLower()
            $hVal  = $lines[$i].Substring($colon + 1).Trim()
            if ($hName -eq "content-length") {
                [int]::TryParse($hVal, [ref]$contentLength) | Out-Null
            }
        }
    }

    $bodyStart = $headerEndIndex + 4
    $alreadyHave = $allBytes.Length - $bodyStart
    $bodyStream = New-Object System.IO.MemoryStream
    if ($alreadyHave -gt 0) {
        $toWrite = [Math]::Min($alreadyHave, $contentLength)
        if ($toWrite -gt 0) {
            $bodyStream.Write($allBytes, $bodyStart, $toWrite)
        }
    }

    while ($bodyStream.Length -lt $contentLength) {
        $remaining = $contentLength - [int]$bodyStream.Length
        $chunkSize = [Math]::Min($buffer.Length, $remaining)
        $read = $stream.Read($buffer, 0, $chunkSize)
        if ($read -le 0) { break }
        $bodyStream.Write($buffer, 0, $read)
    }

    $bodyText = ""
    if ($bodyStream.Length -gt 0) {
        $bodyText = $Utf8NoBom.GetString($bodyStream.ToArray())
    }

    return @{
        Method = $method
        Target = $rawTarget
        Body   = $bodyText
    }
}

Initialize-Database

# Auto-detect available port
while ($true) {
    try {
        $tcp = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
        $tcp.Start()
        break
    } catch {
        $Port++
    }
}

$Url = "http://localhost:$Port"
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   go PAGEZ / goadz Server + Persistent Database Started  " -ForegroundColor Green
Write-Host "   Website      : $Url" -ForegroundColor Yellow
Write-Host "   Admin Portal : $Url/admin.html" -ForegroundColor Magenta
Write-Host "   Database     : $DbPath" -ForegroundColor White
Write-Host "   Admin Login  : admin / 12345" -ForegroundColor Gray
Write-Host "   Press Ctrl+C to stop the server" -ForegroundColor Gray
Write-Host "==========================================================" -ForegroundColor Cyan

# Automatically launch user browser when interactive
if (-not $env:NO_BROWSER) {
    try {
        Start-Process $Url
    } catch {}
}

try {
    while ($true) {
        $client = $tcp.AcceptTcpClient()
        try {
            $stream = $client.GetStream()
            $req = Read-HttpRequest $stream
            if (-not $req) {
                $client.Close()
                continue
            }

            $method = $req.Method
            $rawTarget = $req.Target
            $parts = $rawTarget.Split('?', 2)
            $pathOnly = [System.Uri]::UnescapeDataString($parts[0])
            $queryStr = if ($parts.Length -gt 1) { $parts[1] } else { "" }
            $query = Parse-QueryString $queryStr

            if ($method -eq "OPTIONS") {
                Send-Response $stream 204 "No Content" "text/plain" ([byte[]]@())
                continue
            }

            # ===================== API ROUTES =====================
            if ($pathOnly.StartsWith("/api/")) {
                $db = Read-Database

                # Health check
                if ($method -eq "GET" -and $pathOnly -eq "/api/health") {
                    Send-Json $stream 200 "OK" ([ordered]@{ ok = $true; database = "data/database.json"; userCount = @($db.users).Count; adCount = @($db.ads).Count })
                    continue
                }

                # Check username availability
                if ($method -eq "GET" -and $pathOnly -eq "/api/check-username") {
                    $uname = if ($query.ContainsKey("username")) { $query["username"].Trim() } else { "" }
                    if ([string]::IsNullOrWhiteSpace($uname)) {
                        Send-Json $stream 400 "Bad Request" ([ordered]@{ ok = $false; available = $false; error = "Username is required." })
                        continue
                    }
                    $lower = $uname.ToLowerInvariant()
                    $exists = $false
                    foreach ($u in @($db.users)) {
                        if ($u.username -and $u.username.ToString().Trim().ToLowerInvariant() -eq $lower) {
                            $exists = $true
                            break
                        }
                    }
                    Send-Json $stream 200 "OK" ([ordered]@{ ok = $true; username = $uname; available = (-not $exists) })
                    continue
                }

                # Register new customer account
                if ($method -eq "POST" -and $pathOnly -eq "/api/register") {
                    $payload = $req.Body | ConvertFrom-Json
                    $uname = if ($payload.username) { $payload.username.ToString().Trim() } else { "" }
                    $pass  = if ($payload.password) { $payload.password.ToString() } else { "" }
                    $name  = if ($payload.name) { $payload.name.ToString().Trim() } else { $uname }
                    $email = if ($payload.email) { $payload.email.ToString().Trim().ToLowerInvariant() } else { "" }

                    if ([string]::IsNullOrWhiteSpace($uname) -or [string]::IsNullOrWhiteSpace($pass)) {
                        Send-Json $stream 400 "Bad Request" ([ordered]@{ ok = $false; error = "Username and password are required." })
                        continue
                    }
                    if ($pass.Length -lt 4) {
                        Send-Json $stream 400 "Bad Request" ([ordered]@{ ok = $false; error = "Password must be at least 4 characters." })
                        continue
                    }

                    $unameLower = $uname.ToLowerInvariant()
                    $dupUsername = $false
                    $dupEmail = $false
                    foreach ($u in @($db.users)) {
                        if ($u.username -and $u.username.ToString().Trim().ToLowerInvariant() -eq $unameLower) {
                            $dupUsername = $true
                            break
                        }
                        if (-not [string]::IsNullOrWhiteSpace($email) -and $u.email -and $u.email.ToString().Trim().ToLowerInvariant() -eq $email) {
                            $dupEmail = $true
                            break
                        }
                    }

                    if ($dupUsername) {
                        Send-Json $stream 409 "Conflict" ([ordered]@{ ok = $false; field = "username"; error = "This username ('$uname') is already taken in the database. Please choose a different username." })
                        continue
                    }
                    if ($dupEmail) {
                        Send-Json $stream 409 "Conflict" ([ordered]@{ ok = $false; field = "email"; error = "An account with email '$email' already exists." })
                        continue
                    }

                    $acctType = if ($payload.accountType -eq "business") { "business" } else { "personal" }
                    $role = if ($acctType -eq "business") { "Advertiser" } else { "Member" }
                    $newId = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()

                    $newUser = [ordered]@{
                        id               = $newId
                        name             = $name
                        username         = $uname
                        email            = $email
                        phone            = if ($payload.phone) { $payload.phone.ToString().Trim() } else { "" }
                        location         = if ($payload.location) { $payload.location.ToString().Trim() } else { "Colombo" }
                        password         = $pass
                        accountType      = $acctType
                        role             = $role
                        companyName      = if ($payload.companyName) { $payload.companyName.ToString().Trim() } else { "" }
                        businessCategory = if ($payload.businessCategory) { $payload.businessCategory.ToString().Trim() } else { "" }
                        taxRegNo         = if ($payload.taxRegNo) { $payload.taxRegNo.ToString().Trim() } else { "" }
                        website          = if ($payload.website) { $payload.website.ToString().Trim() } else { "" }
                        businessAddress  = if ($payload.businessAddress) { $payload.businessAddress.ToString().Trim() } else { "" }
                        businessBio      = if ($payload.businessBio) { $payload.businessBio.ToString().Trim() } else { "" }
                        avatar           = if ($payload.avatar) { $payload.avatar.ToString() } else { "" }
                        createdAt        = (Get-Date).ToString("o")
                    }

                    $userList = [System.Collections.ArrayList]@($db.users)
                    [void]$userList.Add($newUser)
                    $db.users = $userList.ToArray()
                    Save-Database $db

                    Send-Json $stream 201 "Created" ([ordered]@{ ok = $true; user = (ConvertTo-SafeUser $newUser) })
                    continue
                }

                # Login
                if ($method -eq "POST" -and $pathOnly -eq "/api/login") {
                    $payload = $req.Body | ConvertFrom-Json
                    $rawId = if ($payload.identifier) { $payload.identifier.ToString().Trim() } elseif ($payload.username) { $payload.username.ToString().Trim() } else { "" }
                    $pass  = if ($payload.password) { $payload.password.ToString() } else { "" }
                    $adminOnly = [bool]$payload.adminOnly

                    if ([string]::IsNullOrWhiteSpace($rawId) -or [string]::IsNullOrWhiteSpace($pass)) {
                        Send-Json $stream 400 "Bad Request" ([ordered]@{ ok = $false; error = "Username and password are required." })
                        continue
                    }

                    $idLower = $rawId.ToLowerInvariant()
                    $idDigits = ($rawId -replace '[^0-9]', '')
                    $matched = $null
                    foreach ($u in @($db.users)) {
                        $uMatch = ($u.username -and $u.username.ToString().Trim().ToLowerInvariant() -eq $idLower)
                        $eMatch = ($u.email -and $u.email.ToString().Trim().ToLowerInvariant() -eq $idLower)
                        $pDigits = if ($u.phone) { ($u.phone.ToString() -replace '[^0-9]', '') } else { "" }
                        $pMatch = ($idDigits.Length -ge 7 -and $pDigits -eq $idDigits)
                        if (($uMatch -or $eMatch -or $pMatch) -and ($u.password -eq $pass)) {
                            $matched = $u
                            break
                        }
                    }

                    if (-not $matched) {
                        Send-Json $stream 401 "Unauthorized" ([ordered]@{ ok = $false; error = "Invalid username or password." })
                        continue
                    }
                    if ($adminOnly -and $matched.role -ne "Admin") {
                        Send-Json $stream 403 "Forbidden" ([ordered]@{ ok = $false; error = "Administrator privileges required." })
                        continue
                    }

                    Send-Json $stream 200 "OK" ([ordered]@{ ok = $true; user = (ConvertTo-SafeUser $matched) })
                    continue
                }

                # Users collection
                if ($method -eq "GET" -and $pathOnly -eq "/api/users") {
                    $safeUsers = New-Object System.Collections.ArrayList
                    foreach ($u in @($db.users)) {
                        [void]$safeUsers.Add((ConvertTo-SafeUser $u))
                    }
                    Send-Json $stream 200 "OK" ([ordered]@{ ok = $true; users = @($safeUsers) })
                    continue
                }

                if ($method -eq "POST" -and $pathOnly -eq "/api/users") {
                    $payload = $req.Body | ConvertFrom-Json
                    $uname = if ($payload.username) { $payload.username.ToString().Trim() } else { "" }
                    $pass  = if ($payload.password) { $payload.password.ToString() } else { "" }
                    if ([string]::IsNullOrWhiteSpace($uname) -or [string]::IsNullOrWhiteSpace($pass)) {
                        Send-Json $stream 400 "Bad Request" ([ordered]@{ ok = $false; error = "Username and password are required." })
                        continue
                    }
                    $unameLower = $uname.ToLowerInvariant()
                    foreach ($u in @($db.users)) {
                        if ($u.username -and $u.username.ToString().Trim().ToLowerInvariant() -eq $unameLower) {
                            Send-Json $stream 409 "Conflict" ([ordered]@{ ok = $false; error = "Username already exists." })
                            continue 2
                        }
                    }
                    $newUser = [ordered]@{
                        id = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
                        name = if ($payload.name) { $payload.name.ToString().Trim() } else { $uname }
                        username = $uname
                        email = if ($payload.email) { $payload.email.ToString().Trim().ToLowerInvariant() } else { "" }
                        phone = if ($payload.phone) { $payload.phone.ToString().Trim() } else { "" }
                        location = if ($payload.location) { $payload.location.ToString().Trim() } else { "Colombo" }
                        password = $pass
                        role = if ($payload.role) { $payload.role.ToString() } else { "Member" }
                        accountType = if ($payload.accountType) { $payload.accountType.ToString() } else { "personal" }
                        companyName = if ($payload.companyName) { $payload.companyName.ToString().Trim() } else { "" }
                        createdAt = (Get-Date).ToString("o")
                    }
                    $userList = [System.Collections.ArrayList]@($db.users)
                    [void]$userList.Add($newUser)
                    $db.users = $userList.ToArray()
                    Save-Database $db
                    Send-Json $stream 201 "Created" ([ordered]@{ ok = $true; user = (ConvertTo-SafeUser $newUser) })
                    continue
                }

                if ($pathOnly -match "^/api/users/([^/]+)$") {
                    $targetId = $Matches[1]
                    $userList = [System.Collections.ArrayList]@($db.users)
                    $idx = -1
                    for ($i = 0; $i -lt $userList.Count; $i++) {
                        if ($userList[$i].id.ToString() -eq $targetId) { $idx = $i; break }
                    }
                    if ($idx -lt 0) {
                        Send-Json $stream 404 "Not Found" ([ordered]@{ ok = $false; error = "User not found." })
                        continue
                    }

                    if ($method -eq "PUT") {
                        $payload = $req.Body | ConvertFrom-Json
                        $u = $userList[$idx]
                        foreach ($prop in @("name", "email", "phone", "location", "companyName", "businessCategory", "taxRegNo", "website", "businessAddress", "businessBio", "role", "accountType", "avatar")) {
                            if ($null -ne $payload.$prop) {
                                $u | Add-Member -NotePropertyName $prop -NotePropertyValue $payload.$prop -Force
                            }
                        }
                        if ($payload.password -and $payload.password.ToString().Length -ge 4) {
                            $u | Add-Member -NotePropertyName password -NotePropertyValue $payload.password.ToString() -Force
                        }
                        $db.users = $userList.ToArray()
                        Save-Database $db
                        Send-Json $stream 200 "OK" ([ordered]@{ ok = $true; user = (ConvertTo-SafeUser $u) })
                        continue
                    }

                    if ($method -eq "DELETE") {
                        if ($userList[$idx].username -eq "admin") {
                            Send-Json $stream 400 "Bad Request" ([ordered]@{ ok = $false; error = "Default admin cannot be deleted." })
                            continue
                        }
                        $userList.RemoveAt($idx)
                        $db.users = $userList.ToArray()
                        Save-Database $db
                        Send-Json $stream 200 "OK" ([ordered]@{ ok = $true })
                        continue
                    }
                }

                # Ads endpoints
                if ($method -eq "GET" -and $pathOnly -eq "/api/ads") {
                    $ownerFilter = if ($query.ContainsKey("owner")) { $query["owner"].Trim().ToLowerInvariant() } else { "" }
                    $adsOut = New-Object System.Collections.ArrayList
                    foreach ($a in @($db.ads)) {
                        if ($ownerFilter) {
                            $aOwner = if ($a.ownerUsername) { $a.ownerUsername.ToString().Trim().ToLowerInvariant() } else { "" }
                            $aEmail = if ($a.sellerEmail) { $a.sellerEmail.ToString().Trim().ToLowerInvariant() } else { "" }
                            if ($aOwner -ne $ownerFilter -and $aEmail -ne $ownerFilter) { continue }
                        }
                        [void]$adsOut.Add($a)
                    }
                    Send-Json $stream 200 "OK" ([ordered]@{ ok = $true; ads = @($adsOut) })
                    continue
                }

                if ($method -eq "POST" -and $pathOnly -eq "/api/ads") {
                    $payload = $req.Body | ConvertFrom-Json
                    if (-not $payload.id) {
                        $payload | Add-Member -NotePropertyName id -NotePropertyValue ("ad_" + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()) -Force
                    }
                    if (-not $payload.adNumber) {
                        $nextNum = [int]$db.nextAdNumber
                        $adNumStr = "AD-" + $nextNum
                        $payload | Add-Member -NotePropertyName adNumber -NotePropertyValue $adNumStr -Force
                        $db | Add-Member -NotePropertyName nextAdNumber -NotePropertyValue ($nextNum + 1) -Force
                    }
                    if (-not $payload.status) {
                        $payload | Add-Member -NotePropertyName status -NotePropertyValue "Approved" -Force
                    }
                    if (-not $payload.postedTime) {
                        $payload | Add-Member -NotePropertyName postedTime -NotePropertyValue "Just now" -Force
                    }
                    if ($null -eq $payload.views) {
                        $payload | Add-Member -NotePropertyName views -NotePropertyValue 0 -Force
                    }
                    $adList = [System.Collections.ArrayList]@($db.ads)
                    $adList.Insert(0, $payload)
                    $db.ads = $adList.ToArray()
                    Save-Database $db
                    Send-Json $stream 201 "Created" ([ordered]@{ ok = $true; ad = $payload })
                    continue
                }

                if ($pathOnly -match "^/api/ads/([^/]+)$") {
                    $adId = $Matches[1]
                    $adList = [System.Collections.ArrayList]@($db.ads)
                    $idx = -1
                    for ($i = 0; $i -lt $adList.Count; $i++) {
                        if ($adList[$i].id.ToString() -eq $adId) { $idx = $i; break }
                    }
                    if ($idx -lt 0) {
                        Send-Json $stream 404 "Not Found" ([ordered]@{ ok = $false; error = "Ad not found." })
                        continue
                    }

                    if ($method -eq "PUT") {
                        $payload = $req.Body | ConvertFrom-Json
                        $ad = $adList[$idx]
                        foreach ($prop in $payload.PSObject.Properties) {
                            if ($prop.Name -eq "id") { continue }
                            $ad | Add-Member -NotePropertyName $prop.Name -NotePropertyValue $prop.Value -Force
                        }
                        $ad | Add-Member -NotePropertyName updatedAt -NotePropertyValue ((Get-Date).ToString("o")) -Force
                        $db.ads = $adList.ToArray()
                        Save-Database $db
                        Send-Json $stream 200 "OK" ([ordered]@{ ok = $true; ad = $ad })
                        continue
                    }

                    if ($method -eq "DELETE") {
                        $adList.RemoveAt($idx)
                        $db.ads = $adList.ToArray()
                        Save-Database $db
                        Send-Json $stream 200 "OK" ([ordered]@{ ok = $true })
                        continue
                    }
                }

                if ($method -eq "POST" -and $pathOnly -match "^/api/ads/([^/]+)/view$") {
                    $adId = $Matches[1]
                    $adList = [System.Collections.ArrayList]@($db.ads)
                    $found = $null
                    foreach ($a in $adList) {
                        if ($a.id.ToString() -eq $adId) { $found = $a; break }
                    }
                    if (-not $found) {
                        Send-Json $stream 404 "Not Found" ([ordered]@{ ok = $false; error = "Ad not found." })
                        continue
                    }
                    $curViews = if ($null -ne $found.views) { [int]$found.views } else { 0 }
                    $newViews = $curViews + 1
                    $found | Add-Member -NotePropertyName views -NotePropertyValue $newViews -Force
                    $db.ads = $adList.ToArray()
                    Save-Database $db
                    Send-Json $stream 200 "OK" ([ordered]@{ ok = $true; id = $adId; views = $newViews })
                    continue
                }

                if ($pathOnly -eq "/api/reports") {
                    if ($method -eq "GET") {
                        Send-Json $stream 200 "OK" ([ordered]@{ ok = $true; reports = @($db.reports) })
                        continue
                    }
                    if ($method -eq "POST") {
                        $payload = $req.Body | ConvertFrom-Json
                        $rep = [ordered]@{
                            id           = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
                            adId         = if ($payload.adId) { $payload.adId.ToString() } else { "" }
                            adTitle      = if ($payload.adTitle) { $payload.adTitle.ToString() } else { "Listing" }
                            reason       = if ($payload.reason) { $payload.reason.ToString() } else { "Reported" }
                            details      = if ($payload.details) { $payload.details.ToString() } else { "" }
                            reporterName = if ($payload.reporterName) { $payload.reporterName.ToString() } else { "Visitor" }
                            status       = "Pending"
                            date         = (Get-Date).ToString("yyyy-MM-dd HH:mm")
                        }
                        $repList = [System.Collections.ArrayList]@($db.reports)
                        $repList.Insert(0, $rep)
                        $db.reports = $repList.ToArray()
                        Save-Database $db
                        Send-Json $stream 201 "Created" ([ordered]@{ ok = $true; report = $rep })
                        continue
                    }
                }

                if ($pathOnly -match "^/api/reports/([^/]+)$") {
                    $repId = $Matches[1]
                    $repList = [System.Collections.ArrayList]@($db.reports)
                    $idx = -1
                    for ($i = 0; $i -lt $repList.Count; $i++) {
                        if ($repList[$i].id.ToString() -eq $repId) { $idx = $i; break }
                    }
                    if ($idx -lt 0) {
                        Send-Json $stream 404 "Not Found" ([ordered]@{ ok = $false; error = "Report not found." })
                        continue
                    }
                    if ($method -eq "PUT") {
                        $payload = $req.Body | ConvertFrom-Json
                        if ($payload.status) {
                            $repList[$idx] | Add-Member -NotePropertyName status -NotePropertyValue $payload.status.ToString() -Force
                        }
                        $db.reports = $repList.ToArray()
                        Save-Database $db
                        Send-Json $stream 200 "OK" ([ordered]@{ ok = $true; report = $repList[$idx] })
                        continue
                    }
                    if ($method -eq "DELETE") {
                        $repList.RemoveAt($idx)
                        $db.reports = $repList.ToArray()
                        Save-Database $db
                        Send-Json $stream 200 "OK" ([ordered]@{ ok = $true })
                        continue
                    }
                }

                # Forgot Password -> Generate & Email OTP
                if ($method -eq "POST" -and $pathOnly -eq "/api/forgot-password") {
                    $payload = $req.Body | ConvertFrom-Json
                    $rawId = if ($payload.identifier) { $payload.identifier.ToString().Trim() } elseif ($payload.email) { $payload.email.ToString().Trim() } else { "" }
                    if ([string]::IsNullOrWhiteSpace($rawId)) {
                        Send-Json $stream 400 "Bad Request" ([ordered]@{ ok = $false; error = "Please enter your registered email address or username." })
                        continue
                    }
                    $idLower = $rawId.ToLowerInvariant()
                    $matched = $null
                    foreach ($u in @($db.users)) {
                        $eMatch = ($u.email -and $u.email.ToString().Trim().ToLowerInvariant() -eq $idLower)
                        $uMatch = ($u.username -and $u.username.ToString().Trim().ToLowerInvariant() -eq $idLower)
                        if ($eMatch -or $uMatch) { $matched = $u; break }
                    }
                    if (-not $matched) {
                        Send-Json $stream 404 "Not Found" ([ordered]@{ ok = $false; error = "No account found for '$rawId'." })
                        continue
                    }
                    $targetEmail = if ($matched.email) { $matched.email.ToString().Trim() } else { "" }
                    if ([string]::IsNullOrWhiteSpace($targetEmail) -or -not $targetEmail.Contains("@")) {
                        Send-Json $stream 400 "Bad Request" ([ordered]@{ ok = $false; error = "This account does not have an email address saved. Contact support or update your profile email." })
                        continue
                    }

                    $otp = (Get-Random -Minimum 100000 -Maximum 999999).ToString()
                    $expiresAt = [DateTimeOffset]::UtcNow.AddMinutes(10).ToUnixTimeMilliseconds()
                    $resets = [System.Collections.ArrayList]@()
                    foreach ($r in @($db.passwordResets)) {
                        if ($r.email -and $r.email.ToString().ToLowerInvariant() -ne $targetEmail.ToLowerInvariant()) {
                            [void]$resets.Add($r)
                        }
                    }
                    [void]$resets.Add([ordered]@{
                        userId    = $matched.id
                        username  = $matched.username
                        email     = $targetEmail.ToLowerInvariant()
                        otp       = $otp
                        expiresAt = $expiresAt
                        createdAt = (Get-Date).ToString("o")
                    })
                    $db.passwordResets = $resets.ToArray()
                    Save-Database $db

                    $mailRes = Send-OtpEmail $db.siteCustomConfig $targetEmail ($matched.name -as [string]) $otp
                    $parts = $targetEmail.Split('@', 2)
                    $masked = if ($parts[0].Length -gt 2) { $parts[0].Substring(0, 2) + "***@" + $parts[1] } else { "***@" + $parts[1] }

                    $respObj = [ordered]@{
                        ok          = $true
                        email       = $targetEmail
                        maskedEmail = $masked
                        delivery    = $mailRes.sentVia
                        message     = if ($mailRes.sentVia -eq "smtp") { "OTP sent to your email ($masked)." } else { "OTP generated for $masked (logged in data/mail_outbox.log; configure SMTP in Admin for live inbox delivery)." }
                    }
                    if ($mailRes.sentVia -ne "smtp") {
                        $respObj["devOtp"] = $otp
                    }
                    Send-Json $stream 200 "OK" $respObj
                    continue
                }

                # Verify Email OTP & Reset Password
                if ($method -eq "POST" -and $pathOnly -eq "/api/reset-password") {
                    $payload = $req.Body | ConvertFrom-Json
                    $emailIn = if ($payload.email) { $payload.email.ToString().Trim().ToLowerInvariant() } else { "" }
                    $otpIn   = if ($payload.otp) { $payload.otp.ToString().Trim() } else { "" }
                    $newPass = if ($payload.newPassword) { $payload.newPassword.ToString() } else { "" }

                    if ([string]::IsNullOrWhiteSpace($emailIn) -or [string]::IsNullOrWhiteSpace($otpIn) -or $newPass.Length -lt 4) {
                        Send-Json $stream 400 "Bad Request" ([ordered]@{ ok = $false; error = "Email, 6-digit OTP, and new password (min 4 chars) are required." })
                        continue
                    }

                    $nowMs = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
                    $validReset = $null
                    foreach ($r in @($db.passwordResets)) {
                        if ($r.email -and $r.email.ToString().ToLowerInvariant() -eq $emailIn -and $r.otp.ToString() -eq $otpIn) {
                            if ([int64]$r.expiresAt -ge $nowMs) {
                                $validReset = $r
                                break
                            }
                        }
                    }

                    if (-not $validReset) {
                        Send-Json $stream 400 "Bad Request" ([ordered]@{ ok = $false; error = "Invalid or expired OTP code. Please request a new code." })
                        continue
                    }

                    $updatedUser = $null
                    foreach ($u in @($db.users)) {
                        if (($u.email -and $u.email.ToString().ToLowerInvariant() -eq $emailIn) -or ($u.id.ToString() -eq $validReset.userId.ToString())) {
                            $u | Add-Member -NotePropertyName password -NotePropertyValue $newPass -Force
                            $updatedUser = $u
                            break
                        }
                    }
                    if (-not $updatedUser) {
                        Send-Json $stream 404 "Not Found" ([ordered]@{ ok = $false; error = "User account not found." })
                        continue
                    }

                    $remaining = [System.Collections.ArrayList]@()
                    foreach ($r in @($db.passwordResets)) {
                        if ($r.email -and $r.email.ToString().ToLowerInvariant() -ne $emailIn) {
                            [void]$remaining.Add($r)
                        }
                    }
                    $db.passwordResets = $remaining.ToArray()
                    Save-Database $db
                    Send-Json $stream 200 "OK" ([ordered]@{ ok = $true; username = $updatedUser.username; message = "Password has been reset successfully!" })
                    continue
                }

                # Full DB sync (for admin & site customization)
                if ($method -eq "GET" -and $pathOnly -eq "/api/db") {
                    $safeUsers = New-Object System.Collections.ArrayList
                    foreach ($u in @($db.users)) {
                        [void]$safeUsers.Add((ConvertTo-SafeUser $u))
                    }
                    $safeCfg = $db.siteCustomConfig
                    Send-Json $stream 200 "OK" ([ordered]@{
                        ok               = $true
                        ads              = @($db.ads)
                        users            = @($safeUsers)
                        categories       = @($db.categories)
                        locations        = @($db.locations)
                        nextAdNumber     = $db.nextAdNumber
                        banners          = @($db.banners)
                        bookings         = @($db.bookings)
                        reports          = @($db.reports)
                        siteCustomConfig = $safeCfg
                    })
                    continue
                }

                if ($method -eq "POST" -and $pathOnly -eq "/api/db") {
                    $payload = $req.Body | ConvertFrom-Json
                    if ($null -ne $payload.ads)              { $db.ads = @($payload.ads) }
                    if ($null -ne $payload.categories)       { $db.categories = @($payload.categories) }
                    if ($null -ne $payload.locations)        { $db | Add-Member -NotePropertyName locations -NotePropertyValue @($payload.locations) -Force }
                    if ($null -ne $payload.nextAdNumber)     { $db | Add-Member -NotePropertyName nextAdNumber -NotePropertyValue ([int]$payload.nextAdNumber) -Force }
                    if ($null -ne $payload.banners)          { $db.banners = @($payload.banners) }
                    if ($null -ne $payload.bookings)         { $db.bookings = @($payload.bookings) }
                    if ($null -ne $payload.reports)          { $db.reports = @($payload.reports) }
                    if ($null -ne $payload.siteCustomConfig) { $db | Add-Member -NotePropertyName siteCustomConfig -NotePropertyValue $payload.siteCustomConfig -Force }
                    Save-Database $db
                    Send-Json $stream 200 "OK" ([ordered]@{ ok = $true })
                    continue
                }

                Send-Json $stream 404 "Not Found" ([ordered]@{ ok = $false; error = "API endpoint not found." })
                continue
            }

            # ===================== STATIC FILES =====================
            if ($pathOnly -eq "/" -or [string]::IsNullOrWhiteSpace($pathOnly)) {
                $pathOnly = "/index.html"
            }

            # Protect database file from direct static HTTP download
            if ($pathOnly.ToLowerInvariant().StartsWith("/data/")) {
                $msg = $Utf8NoBom.GetBytes("403 Forbidden")
                Send-Response $stream 403 "Forbidden" "text/plain; charset=utf-8" $msg
                continue
            }

            $relPath = $pathOnly.TrimStart('/').Replace('/', [System.IO.Path]::DirectorySeparatorChar)
            $fullPath = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($BaseDir, $relPath))

            # Prevent directory traversal outside BaseDir
            $baseResolved = [System.IO.Path]::GetFullPath($BaseDir)
            if (-not $fullPath.StartsWith($baseResolved, [System.StringComparison]::OrdinalIgnoreCase)) {
                $msg = $Utf8NoBom.GetBytes("403 Forbidden")
                Send-Response $stream 403 "Forbidden" "text/plain; charset=utf-8" $msg
                continue
            }

            if ([System.IO.File]::Exists($fullPath)) {
                $ext = [System.IO.Path]::GetExtension($fullPath).ToLower()
                $contentType = if ($MimeTypes.ContainsKey($ext)) { $MimeTypes[$ext] } else { "application/octet-stream" }
                $bytes = [System.IO.File]::ReadAllBytes($fullPath)
                Send-Response $stream 200 "OK" $contentType $bytes
                Write-Host "[$method] 200 $pathOnly" -ForegroundColor Green
            } else {
                $notFoundMsg = $Utf8NoBom.GetBytes("<!doctype html><html><body style='font-family:sans-serif;text-align:center;padding:50px;'><h1>404 Not Found</h1><p>Requested file $pathOnly was not found.</p><a href='/'>Go to Homepage</a></body></html>")
                Send-Response $stream 404 "Not Found" "text/html; charset=utf-8" $notFoundMsg
                Write-Host "[$method] 404 $pathOnly" -ForegroundColor Red
            }
        } catch {
            Write-Host "[ERR] $($_.Exception.Message)" -ForegroundColor Red
            try {
                Send-Json $stream 500 "Internal Server Error" ([ordered]@{ ok = $false; error = $_.Exception.Message })
            } catch {}
        } finally {
            try { $stream.Flush() } catch {}
            try { $client.Close() } catch {}
        }
    }
} finally {
    $tcp.Stop()
}
