<?php

return [
    'max_concurrent_tasks' => env('CYYMUSE_MAX_CONCURRENT_TASKS', 3),
    'max_failover_attempts' => env('CYYMUSE_MAX_FAILOVER_ATTEMPTS', 3),
    'keepalive_interval_minutes' => env('CYYMUSE_KEEPALIVE_INTERVAL', 15),
    'redeem_window_hours' => 48,
];
