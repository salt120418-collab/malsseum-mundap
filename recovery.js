const messages = {
  ko: {
    brand: '말씀문답', verify: '이메일 인증', reset: '비밀번호 재설정', confirm: '인증하기', save: '새 비밀번호 저장',
    password: '새 비밀번호 (8자 이상)', repeat: '새 비밀번호 확인', mismatch: '두 비밀번호를 똑같이 입력해 주세요.',
    verified: '복구용 이메일을 인증했어요. 앱으로 돌아가시면 됩니다.',
    changed: '비밀번호를 바꿨어요. 앱에서 기존 닉네임과 새 비밀번호로 로그인하세요.',
    invalid: '만료되었거나 이미 사용한 링크예요. 앱에서 새 메일을 요청해 주세요.',
    retry: '완료하지 못했어요. 연결을 확인한 뒤 다시 시도해 주세요.',
    weak: '더 강한 비밀번호를 입력해 주세요.', busy: '확인 중…'
  },
  en: {
    brand: 'Bible Q&A', verify: 'Verify recovery email', reset: 'Reset your password', confirm: 'Verify email', save: 'Save new password',
    password: 'New password (at least 8 characters)', repeat: 'Confirm new password', mismatch: 'Enter the same password in both fields.',
    verified: 'Your recovery email is verified. You can return to the app.',
    changed: 'Your password has been changed. Sign in to the app with your nickname and new password.',
    invalid: 'This link has expired or has already been used. Request a new email in the app.',
    retry: 'Could not finish. Check your connection and try again.',
    weak: 'Please choose a stronger password.', busy: 'Checking…'
  },
  es: {
    brand: 'Preguntas bíblicas', verify: 'Verificar correo de recuperación', reset: 'Restablecer la contraseña', confirm: 'Verificar correo', save: 'Guardar nueva contraseña',
    password: 'Nueva contraseña (mínimo 8 caracteres)', repeat: 'Confirmar nueva contraseña', mismatch: 'Escribe la misma contraseña en ambos campos.',
    verified: 'Tu correo de recuperación está verificado. Puedes volver a la aplicación.',
    changed: 'Has cambiado tu contraseña. Inicia sesión en la aplicación con tu apodo y la nueva contraseña.',
    invalid: 'Este enlace ha caducado o ya se ha usado. Solicita otro correo desde la aplicación.',
    retry: 'No se pudo completar. Comprueba tu conexión y vuelve a intentarlo.',
    weak: 'Elige una contraseña más segura.', busy: 'Comprobando…'
  }
};
const language = new URLSearchParams(location.search).get('lang');
const lang = Object.hasOwn(messages, language) ? language : 'ko';
const copy = messages[lang];
const match = /^#(verify|reset)\/([A-Za-z0-9_-]{43})$/.exec(location.hash);
history.replaceState(null, '', location.pathname + location.search);
document.documentElement.lang = lang;
const el = id => document.getElementById(id);
const kind = match?.[1];
el('brand').textContent = copy.brand;
el('title').textContent = kind ? copy[kind] : copy.brand;
document.title = el('title').textContent + ' · ' + copy.brand;
el('action').hidden = !match;
el('passwords').hidden = kind !== 'reset';
el('password').required = el('repeat').required = kind === 'reset';
el('password-label').textContent = copy.password;
el('repeat-label').textContent = copy.repeat;
el('submit').textContent = kind === 'verify' ? copy.confirm : copy.save;
if (!match) el('status').textContent = copy.invalid;

let sending = false;
el('action').addEventListener('submit', async event => {
  event.preventDefault();
  if (sending || !match) return;
  const password = el('password').value;
  if (kind === 'reset' && password !== el('repeat').value) {
    el('status').textContent = copy.mismatch;
    return;
  }
  sending = true;
  el('submit').disabled = true;
  el('status').textContent = copy.busy;
  try {
    const [{app, functions}, {httpsCallable}, authSdk] = await Promise.all([
      import('./firebase-client.js'),
      import('https://www.gstatic.com/firebasejs/12.2.1/firebase-functions.js'),
      import('https://www.gstatic.com/firebasejs/12.2.1/firebase-auth.js')
    ]);
    const auth = authSdk.initializeAuth(app, {persistence: authSdk.inMemoryPersistence});
    const {data} = await httpsCallable(functions, 'safetyRedeemRecovery')({kind, token: match[2]});
    if (kind === 'reset') {
      // The password goes only to Firebase Authentication. The nickname login and UID stay linked.
      await authSdk.confirmPasswordReset(auth, data.oobCode, password);
    }
    el('action').reset();
    el('action').hidden = true;
    el('status').textContent = kind === 'verify' ? copy.verified : copy.changed;
  } catch (error) {
    if (['functions/failed-precondition', 'auth/invalid-action-code', 'auth/expired-action-code', 'auth/user-disabled', 'auth/user-not-found'].includes(error?.code)) {
      el('action').reset();
      el('action').hidden = true;
      el('status').textContent = copy.invalid;
    } else {
      el('status').textContent = ['auth/weak-password','auth/password-does-not-meet-requirements'].includes(error?.code) ? copy.weak : copy.retry;
    }
  } finally {
    sending = false;
    el('submit').disabled = false;
  }
});
