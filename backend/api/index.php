<?php
declare(strict_types=1);

/**
 * Bubble Paglu – Hostinger-compatible PHP 8 REST API starter.
 * All DB queries use PDO prepared statements. Configure DB_* via environment.
 * Keep admin routes deployed on a separate subdomain/auth boundary.
 */

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

function jsonResponse(array $payload, int $status = 200): never {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_SLASHES);
    exit;
}

function getPdo(): PDO {
    $host = getenv('DB_HOST') ?: '127.0.0.1';
    $db = getenv('DB_NAME') ?: 'bubble_paglu';
    $user = getenv('DB_USER') ?: '';
    $pass = getenv('DB_PASS') ?: '';
    $dsn = "mysql:host={$host};dbname={$db};charset=utf8mb4";
    return new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
}

if ($path === '/api/health' && $method === 'GET') {
    jsonResponse(['ok' => true, 'service' => 'bubble-paglu-api', 'version' => '1.0.0']);
}

if ($path === '/api/leaderboards' && $method === 'GET') {
    $mode = preg_replace('/[^a-z_]/', '', $_GET['mode'] ?? 'classic');
    try {
        $pdo = getPdo();
        $stmt = $pdo->prepare(
            'SELECT l.score, l.achieved_at, p.display_name
             FROM leaderboards l
             JOIN player_profiles p ON p.user_id = l.user_id
             WHERE l.mode = :mode
             ORDER BY l.score DESC
             LIMIT 50'
        );
        $stmt->execute([':mode' => $mode]);
        jsonResponse(['mode' => $mode, 'entries' => $stmt->fetchAll()]);
    } catch (Throwable $e) {
        jsonResponse(['error' => 'Database unavailable'], 503);
    }
}

if ($path === '/api/sync/save' && $method === 'POST') {
    // Requires verified bearer session token in production deployment
    jsonResponse(['error' => 'Authentication middleware must be configured before cloud sync'], 501);
}

jsonResponse(['error' => 'Not found'], 404);
