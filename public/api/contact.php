<?php
/**
 * Kontaktformular-Endpunkt – ersetzt die Node.js-Route POST /api/contact.
 *
 * Erwartet JSON-Body mit: name, email, subject, message, consent
 *                          optional: company, phone, website (Honeypot)
 *
 * Konfiguration: ../config.php (liegt AUSSERHALB von public/, nicht öffentlich erreichbar)
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

// Nur POST erlauben
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'method_not_allowed']);
    exit;
}

// ---------- Konfiguration laden ----------

// 1. Neben public/ (Repo-Layout, Web-Root = public/)
// 2. In private/ im Web-Root (World4You: Web-Root = FTP-Root, Ordner per .htaccess gesperrt)
$configCandidates = [
    __DIR__ . '/../../config.php',
    __DIR__ . '/../private/config.php',
];
$configPath = null;
foreach ($configCandidates as $candidate) {
    if (file_exists($candidate)) {
        $configPath = $candidate;
        break;
    }
}
if ($configPath === null) {
    error_log('contact.php: config.php nicht gefunden (gesucht: ' . implode(', ', $configCandidates) . ')');
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'server_config']);
    exit;
}

$config = require $configPath;

// ---------- Einfaches Rate-Limiting (IP-basiert, Datei mit Lock) ----------
// Session-Cookies kann ein Client einfach weglassen – daher IP + Datei statt $_SESSION.

$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$now = time();
$windowSec = 60;
$maxRequests = 5;

$rateLimitFile = sys_get_temp_dir() . '/sefer-contact-' . md5($ip) . '.json';
$fp = fopen($rateLimitFile, 'c+');
flock($fp, LOCK_EX);

$timestamps = json_decode(stream_get_contents($fp) ?: '[]', true);
if (!is_array($timestamps)) {
    $timestamps = [];
}

// Alte Einträge entfernen
$timestamps = array_values(array_filter(
    $timestamps,
    fn(int $ts) => $ts > $now - $windowSec
));

if (count($timestamps) >= $maxRequests) {
    flock($fp, LOCK_UN);
    fclose($fp);
    http_response_code(429);
    echo json_encode(['ok' => false, 'error' => 'rate_limit']);
    exit;
}

$timestamps[] = $now;
ftruncate($fp, 0);
rewind($fp);
fwrite($fp, json_encode($timestamps));
fflush($fp);
flock($fp, LOCK_UN);
fclose($fp);

// ---------- JSON-Body lesen ----------

$raw = file_get_contents('php://input');
$data = json_decode($raw, true);

if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'validation']);
    exit;
}

$name    = trim((string)($data['name'] ?? ''));
$email   = trim((string)($data['email'] ?? ''));
$company = trim((string)($data['company'] ?? ''));
$phone   = trim((string)($data['phone'] ?? ''));
$subject = trim((string)($data['subject'] ?? ''));
$message = trim((string)($data['message'] ?? ''));
$consent = $data['consent'] ?? false;
$website = trim((string)($data['website'] ?? ''));  // Honeypot

// $name und $subject landen in Mail-Headern bzw. im Subject von mail() –
// Zeilenumbrüche entfernen, um Header-Injection (z. B. eingeschleustes "Bcc:") zu verhindern.
$name    = str_replace(["\r", "\n"], '', $name);
$subject = str_replace(["\r", "\n"], '', $subject);

// ---------- Honeypot ----------
// Bots füllen das unsichtbare Feld – nach außen wie Erfolg antworten
if ($website !== '') {
    echo json_encode(['ok' => true]);
    exit;
}

// ---------- Validierung ----------

$emailValid = filter_var($email, FILTER_VALIDATE_EMAIL) !== false;

if ($name === '' || $message === '' || $subject === '' || !$emailValid || $consent !== true) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'validation']);
    exit;
}

// ---------- Mail zusammenbauen & versenden ----------

$mailSubject = "Anfrage über Webseite: {$subject}";
$mailBody = implode("\n", [
    "Name: {$name}",
    "E-Mail: {$email}",
    "Firma: " . ($company ?: '-'),
    "Telefon: " . ($phone ?: '-'),
    "Betreff: {$subject}",
    "",
    $message,
]);

try {
    // PHPMailer verwenden, falls vorhanden (empfohlen für SMTP)
    $phpmailerPath = __DIR__ . '/../../vendor/PHPMailer/src/PHPMailer.php';
    $smtpPath      = __DIR__ . '/../../vendor/PHPMailer/src/SMTP.php';
    $exceptionPath = __DIR__ . '/../../vendor/PHPMailer/src/Exception.php';

    if (file_exists($phpmailerPath)) {
        require_once $exceptionPath;
        require_once $phpmailerPath;
        require_once $smtpPath;

        $mail = new PHPMailer\PHPMailer\PHPMailer(true);
        $mail->isSMTP();
        $mail->Host       = $config['SMTP_HOST'];
        $mail->Port       = (int)$config['SMTP_PORT'];
        $mail->SMTPSecure = $config['SMTP_SECURE'] === 'true'
            ? PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_SMTPS
            : PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_STARTTLS;
        $mail->SMTPAuth   = true;
        $mail->Username   = $config['SMTP_USER'];
        $mail->Password   = $config['SMTP_PASS'];
        $mail->CharSet    = 'UTF-8';

        $mail->setFrom($config['MAIL_FROM'], 'Adis Sefer Webseite');
        $mail->addAddress($config['MAIL_TO']);
        $mail->addReplyTo($email, $name);
        $mail->Subject = $mailSubject;
        $mail->Body    = $mailBody;

        $mail->send();
    } else {
        // Fallback: PHP mail() – funktioniert auf den meisten Shared-Hosting-Servern
        $headers  = "From: {$config['MAIL_FROM']}\r\n";
        $headers .= "Reply-To: \"{$name}\" <{$email}>\r\n";
        $headers .= "Content-Type: text/plain; charset=UTF-8\r\n";

        $sent = mail($config['MAIL_TO'], $mailSubject, $mailBody, $headers);
        if (!$sent) {
            throw new \RuntimeException('mail() returned false');
        }
    }

    echo json_encode(['ok' => true]);
} catch (\Throwable $e) {
    error_log('contact.php Mailversand fehlgeschlagen: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'send_failed']);
}
