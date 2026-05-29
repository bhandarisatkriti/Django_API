const storageKeys = {
  access: 'jwt_demo_access',
  refresh: 'jwt_demo_refresh',
};

const apiBaseUrlInput = document.querySelector('#apiBaseUrl') || { value: '127.0.0.1:8000' };
const authStatus = document.querySelector('#authStatus');
const accessTokenOutput = document.querySelector('#accessToken');
const refreshTokenOutput = document.querySelector('#refreshToken');
const responseOutput = document.querySelector('#responseOutput');
const withoutTokenRequest = document.querySelector('#withoutTokenRequest');
const withTokenRequest = document.querySelector('#withTokenRequest');
const withoutTokenResponse = document.querySelector('#withoutTokenResponse');
const withTokenResponse = document.querySelector('#withTokenResponse');
const accessTokenTimer = document.querySelector('#accessTokenTimer');

let tokenTimerId = null;

function getApiBaseUrl() {
  return apiBaseUrlInput.value.replace(/\/$/, '');
}

function getTokens() {
  return {
    access: localStorage.getItem(storageKeys.access) || '',
    refresh: localStorage.getItem(storageKeys.refresh) || '',
  };
}

function setTokens(tokens) {
  if (tokens.access) {
    localStorage.setItem(storageKeys.access, tokens.access);
  }

  if (tokens.refresh) {
    localStorage.setItem(storageKeys.refresh, tokens.refresh);
  }

  renderTokens();
}

function clearTokens() {
  localStorage.removeItem(storageKeys.access);
  localStorage.removeItem(storageKeys.refresh);
  renderTokens();
}

function decodeJwtPayload(token) {
  if (!token) {
    return null;
  }

  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((char) => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`)
        .join('')
    );

    return JSON.parse(json);
  } catch {
    return null;
  }
}

function getAccessTokenExpiryMs() {
  const { access } = getTokens();
  const payload = decodeJwtPayload(access);
  return payload && payload.exp ? payload.exp * 1000 : null;
}

function renderAccessTokenTimer() {
  const expiryMs = getAccessTokenExpiryMs();

  if (!expiryMs) {
    accessTokenTimer.textContent = 'No token';
    return;
  }

  const secondsLeft = Math.max(0, Math.ceil((expiryMs - Date.now()) / 1000));

  if (secondsLeft === 0) {
    accessTokenTimer.textContent = 'Expired. Next protected call will refresh.';
    return;
  }

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, '0');
  accessTokenTimer.textContent = `${minutes}:${seconds}`;
}

function startAccessTokenTimer() {
  if (tokenTimerId) {
    clearInterval(tokenTimerId);
  }

  renderAccessTokenTimer();
  tokenTimerId = setInterval(renderAccessTokenTimer, 1000);
}

function renderTokens() {
  const tokens = getTokens();
  accessTokenOutput.value = tokens.access;
  refreshTokenOutput.value = tokens.refresh;

  const isSignedIn = Boolean(tokens.access);
  authStatus.textContent = isSignedIn ? 'Access token stored' : 'Signed out';
  authStatus.classList.toggle('active', isSignedIn);
  renderProtectedRequestPreviews();
  startAccessTokenTimer();
}

function shortToken(token) {
  if (!token) {
    return '<missing access token>';
  }

  return `${token.slice(0, 28)}...${token.slice(-18)}`;
}

function renderProtectedRequestPreviews() {
  const { access } = getTokens();
  const url = `${getApiBaseUrl()}/api/products/`;

  withoutTokenRequest.textContent = [
    'GET ' + url,
    '',
    'Headers:',
    'Content-Type: application/json',
  ].join('\n');

  withTokenRequest.textContent = [
    'GET ' + url,
    '',
    'Headers:',
    'Content-Type: application/json',
    `Authorization: Bearer ${shortToken(access)}`,
  ].join('\n');
}

function showResponse(data) {
  responseOutput.textContent = JSON.stringify(data, null, 2);
}

function showPanelResponse(element, data) {
  element.textContent = JSON.stringify(data, null, 2);
}

function formDataToObject(form) {
  return Object.fromEntries(new FormData(form).entries());
}

async function apiRequest(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    throw {
      status: response.status,
      data,
    };
  }

  return data;
}

async function refreshAccessToken() {
  const { refresh } = getTokens();

  if (!refresh) {
    throw {
      status: 401,
      data: {
        detail: 'No refresh token is stored. Please login again.',
      },
    };
  }

  const data = await apiRequest('/api/user/token/refresh/', {
    method: 'POST',
    body: JSON.stringify({ refresh }),
  });

  setTokens(data);
  return data.access;
}

async function authenticatedApiRequest(path, options = {}) {
  const { access } = getTokens();

  try {
    return await apiRequest(path, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${access}`,
      },
    });
  } catch (error) {
    if (error.status !== 401) {
      throw error;
    }

    const newAccess = await refreshAccessToken();
    const data = await apiRequest(path, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${newAccess}`,
      },
    });

    return {
      autoRefreshed: true,
      data,
    };
  }
}

async function handleSubmit(event, action) {
  event.preventDefault();

  try {
    const data = await action(event.currentTarget);
    showResponse(data);
  } catch (error) {
    showResponse(error);
  }
}

document.querySelector('#registerForm').addEventListener('submit', (event) => {
  handleSubmit(event, async (form) => {
    const data = await apiRequest('/api/user/register/', {
      method: 'POST',
      body: JSON.stringify(formDataToObject(form)),
    });

    setTokens(data.tokens);
    form.reset();
    return data;
  });
});

document.querySelector('#loginForm').addEventListener('submit', (event) => {
  handleSubmit(event, async (form) => {
    const data = await apiRequest('/api/user/login/', {
      method: 'POST',
      body: JSON.stringify(formDataToObject(form)),
    });

    setTokens(data.tokens);
    form.reset();
    return data;
  });
});

document.querySelector('#refreshTokenButton').addEventListener('click', async () => {
  try {
    const { refresh } = getTokens();
    const data = await apiRequest('/api/user/token/refresh/', {
      method: 'POST',
      body: JSON.stringify({ refresh }),
    });

    setTokens(data);
    showResponse(data);
  } catch (error) {
    showResponse(error);
  }
});

document.querySelector('#loadProductsButton').addEventListener('click', async () => {
  try {
    const result = await authenticatedApiRequest('/api/products/');

    showPanelResponse(withTokenResponse, {
      request: 'Authorization header sent with this API call.',
      refreshBehavior: result.autoRefreshed
        ? 'Access token was expired. Frontend called refresh API, saved the new access token, then retried this request.'
        : 'Access token worked. Refresh API was not needed.',
      status: 200,
      data: result.autoRefreshed ? result.data : result,
    });
  } catch (error) {
    showPanelResponse(withTokenResponse, error);
  }
});

document.querySelector('#loadProductsWithoutTokenButton').addEventListener('click', async () => {
  try {
    const data = await apiRequest('/api/products/');
    showPanelResponse(withoutTokenResponse, data);
  } catch (error) {
    showPanelResponse(withoutTokenResponse, {
      request: 'No Authorization header was sent with this API call.',
      result: 'The browser may have tokens stored, but this request is still unauthenticated.',
      ...error,
    });
  }
});

document.querySelector('#productForm').addEventListener('submit', (event) => {
  handleSubmit(event, async (form) => {
    const payload = formDataToObject(form);
    payload.price = Number(payload.price);

    const data = await authenticatedApiRequest('/api/products/create/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    form.reset();
    return data;
  });
});

document.querySelector('#logoutButton').addEventListener('click', () => {
  clearTokens();
  showResponse({ message: 'Tokens removed from localStorage.' });
});

apiBaseUrlInput.addEventListener('input', renderProtectedRequestPreviews);

renderTokens();
