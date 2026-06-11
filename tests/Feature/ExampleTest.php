<?php

test('the application redirects root to the frontend entry point', function () {
    $response = $this->get('/');

    $response->assertRedirect('/index.html');
});
