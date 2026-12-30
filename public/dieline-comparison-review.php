<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function reply(int $status, array $payload): void {
    http_response_code($status);
    echo json_encode($payload, JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
$root = dirname(__DIR__).'/storage/app/private/dieline-review';
$secret = @file_get_contents($root.'/access.sha256');
$key = $_SERVER['HTTP_X_DIELINE_REVIEW_KEY'] ?? '';
if ($secret === false || !preg_match('/^[a-f0-9]{64}$/D', trim($secret))) {
    reply(503, ['error' => 'Shared review is not configured.']);
}
if (strlen($key) > 80 || !hash_equals(trim($secret), hash('sha256', $key))) {
    reply(401, ['error' => 'Enter the team review code.']);
}
$method = $_SERVER['REQUEST_METHOD'];
if ($method !== 'GET' && $method !== 'POST') {
    header('Allow: GET, POST');
    reply(405, ['error' => 'Method not allowed.']);
}
$body = [];
$slug = '';
$op = '';
$reviewers = ['Asad','Usama','Hassan','Faruk','Abdullah','Sarim'];
if ($method === 'POST') {
    if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') {
        reply(415, ['error' => 'JSON required.']);
    }
    $raw = file_get_contents('php://input', false, null, 0, 12001);
    if ($raw === false || strlen($raw) > 12000) reply(413, ['error' => 'Request too large.']);
    $body = json_decode($raw, true, 8);
    if (!is_array($body)) reply(400, ['error' => 'Invalid request.']);
    $slug = $body['slug'] ?? '';
    $op = $body['op'] ?? '';
    if (!is_string($slug) || !preg_match('/^[a-z0-9][a-z0-9-]{0,119}$/D', $slug)) {
        reply(422, ['error' => 'Unknown dieline.']);
    }
    if ($op === 'task' || $op === 'comment') {
        $defaults = json_decode((string)file_get_contents(__DIR__.'/dieline-assignments.json'), true);
        if (!isset($defaults[$slug])) reply(422, ['error' => 'Unknown assignment.']);
    } elseif (strpos((string)file_get_contents(__DIR__.'/dieline-comparison.html'), 'data-review-slug="'.$slug.'"') === false) {
        reply(422, ['error' => 'Unknown dieline.']);
    }
    if ($op === 'task') {
        $field = $body['field'] ?? null;
        $value = $body['value'] ?? null;
        $choices = ['owner' => array_merge([''], $reviewers), 'status' => ['Pending','In progress','Done']];
        if (!is_string($field) || !in_array($value, $choices[$field] ?? [], true)) {
            reply(422, ['error' => 'Invalid assignment or status.']);
        }
    } elseif ($op === 'comment') {
        $note = $body['text'] ?? null;
        if (!is_string($note) || trim($note) === '' || !preg_match('/^.{1,2000}$/usD', trim($note))) {
            reply(422, ['error' => 'Enter a comment of 1–2,000 characters.']);
        }
    } elseif ($op === 'approve') {
        if (!in_array($body['name'] ?? null, $reviewers, true)) {
            reply(422, ['error' => 'Choose a reviewer.']);
        }
    } elseif ($op !== 'undo') {
        reply(422, ['error' => 'Unknown action.']);
    }
}
$lock = @fopen($root.'/write.lock', 'c');
if (!$lock || !flock($lock, $method === 'GET' ? LOCK_SH : LOCK_EX)) {
    reply(503, ['error' => 'Review storage unavailable.']);
}
$file = $root.'/state.json';
$state = ['approvals' => [], 'comments' => []];
if (is_file($file)) {
    $state = json_decode((string)@file_get_contents($file), true);
    if (!is_array($state) || !isset($state['approvals'], $state['comments'])) {
        reply(503, ['error' => 'Review storage could not be read.']);
    }
}
if ($method === 'POST') {
    if ($op === 'task') {
        // Check only the edited field under the write lock so simultaneous edits to other fields survive.
        $original = $defaults[$slug][$field];
        $current = $state['tasks'][$slug][$field] ?? $original;
        if (($body['previous'] ?? null) !== $current) {
            reply(409, ['error' => 'Someone changed this row. Review the latest value and try again.']);
        }
        if ($value === $original) {
            unset($state['tasks'][$slug][$field]);
            if (empty($state['tasks'][$slug])) unset($state['tasks'][$slug]);
            if (empty($state['tasks'])) unset($state['tasks']);
        } else {
            $state['tasks'][$slug][$field] = $value;
        }
    } elseif ($op === 'comment') {
        if (count($state['comments'][$slug] ?? []) >= 500) reply(409, ['error' => 'This comment thread is full.']);
        $state['comments'][$slug][] = ['text' => trim($note), 'at' => gmdate('c')];
    } elseif ($op === 'approve') {
        if (isset($state['approvals'][$slug])) reply(409, ['error' => 'Already approved. Refresh and check the reviewer.']);
        $state['approvals'][$slug] = ['name' => $body['name'], 'id' => bin2hex(random_bytes(10))];
    } else {
        $existing = $state['approvals'][$slug] ?? null;
        if (!$existing || ($body['id'] ?? null) !== $existing['id']) {
            reply(409, ['error' => 'Approval changed. Refresh and try again.']);
        }
        unset($state['approvals'][$slug]);
    }
    $encoded = json_encode($state, JSON_INVALID_UTF8_SUBSTITUTE);
    $tmp = tempnam($root, 'pending-');
    if ($encoded === false || $tmp === false || @file_put_contents($tmp, $encoded) !== strlen($encoded) || !@rename($tmp, $file)) {
        if (is_string($tmp)) @unlink($tmp);
        reply(503, ['error' => 'Change could not be saved.']);
    }
}
reply(200, $state);
