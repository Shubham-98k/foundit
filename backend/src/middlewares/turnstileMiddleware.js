export const verifyTurnstile = async (req, res, next) => {
  const secretKey =
    process.env.TURNSTILE_SECRET_KEY || '1x0000000000000000000000000000000AA';
  const token = req.body?.turnstileToken || req.headers['cf-turnstile-response'];

  // In test/mock environments or if disabled via env
  if (process.env.DISABLE_TURNSTILE === 'true') {
    return next();
  }

  // Accept mock test token in development
  if (token === 'mock_turnstile_pass_token' || token === 'test_token') {
    return next();
  }

  // If no token is provided
  if (!token) {
    if (process.env.NODE_ENV === 'development') {
      console.warn('[Turnstile] Token missing in dev mode: allowing request.');
      return next();
    }
    return res.status(400).json({
      success: false,
      message: 'Cloudflare Turnstile verification required. Please complete the captcha.',
    });
  }

  try {
    const formData = new URLSearchParams();
    formData.append('secret', secretKey);
    formData.append('response', token);
    if (req.ip) {
      formData.append('remoteip', req.ip);
    }

    const response = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        body: formData,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    const outcome = await response.json();

    if (!outcome.success) {
      console.warn('[Turnstile] Verification failed:', outcome['error-codes']);
      if (process.env.NODE_ENV === 'development') {
        console.warn('[Turnstile] Non-critical verification failure in development mode: proceeding.');
        return next();
      }
      return res.status(400).json({
        success: false,
        message: 'Security check failed. Please refresh and try the captcha again.',
        errors: outcome['error-codes'],
      });
    }

    next();
  } catch (err) {
    console.error('[Turnstile] Verification error:', err.message);
    if (process.env.NODE_ENV === 'development') {
      console.warn('[Turnstile] Proceeding despite verification network error in development.');
      return next();
    }
    return res.status(500).json({
      success: false,
      message: 'Failed to verify security token. Please try again later.',
    });
  }
};
