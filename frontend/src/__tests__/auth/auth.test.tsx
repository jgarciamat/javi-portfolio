import { Capacitor } from '@capacitor/core';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Link, Route, Routes } from 'react-router-dom';
import { authApi } from '@core/api/authApi';
import { ApiError } from '@core/api/http';
import { ForgotPasswordPage } from '@modules/auth/ui/ForgotPasswordPage';
import { LoginPage } from '@modules/auth/ui/LoginPage';
import { PrivacyPolicyPage } from '@modules/auth/ui/PrivacyPolicyPage';
import { ProfilePage } from '@modules/auth/ui/ProfilePage';
import { RegisterPage } from '@modules/auth/ui/RegisterPage';
import { ResetPasswordPage } from '@modules/auth/ui/ResetPasswordPage';
import { VerifyEmailPage } from '@modules/auth/ui/VerifyEmailPage';
import { TermsPage } from '@modules/billing/ui/TermsPage';
import { AuthPage } from '@shared/components/AuthPage';
import { AVATAR_CHOICES, DEFAULT_AVATAR } from '@modules/auth/domain/avatar';
import { createFakeApi } from '@test-utils/fakeApi';
import * as f from '@test-utils/fixtures';
import { renderWithProviders, tr } from '@test-utils/render';

const STRONG = 'Sup3r-secret!';

beforeEach(() => {
  localStorage.clear();
  jest.restoreAllMocks();
});

const publicRender = (ui: React.ReactElement, route = '/') =>
  renderWithProviders(ui, { authenticated: false, route });

// ─── Login ───────────────────────────────────────────────────────────────────

describe('LoginPage', () => {
  const fill = () => {
    fireEvent.change(screen.getByLabelText(tr('app.auth.login.emailLabel')), {
      target: { value: 'ana@example.com' },
    });
    fireEvent.change(screen.getByLabelText(tr('app.auth.login.passwordLabel')), {
      target: { value: STRONG },
    });
  };

  it('signs in, remembers the e-mail and calls onSuccess', async () => {
    const login = jest
      .spyOn(authApi, 'login')
      .mockResolvedValue({ accessToken: 'a', refreshToken: 'r', user: f.user() });
    const onSuccess = jest.fn();
    publicRender(<LoginPage onSwitch={jest.fn()} onForgot={jest.fn()} onSuccess={onSuccess} />);
    fill();
    fireEvent.click(screen.getByRole('checkbox', { name: tr('app.auth.login.remember') }));
    fireEvent.click(screen.getByRole('button', { name: tr('app.auth.login.submit') }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(login).toHaveBeenCalledWith({ email: 'ana@example.com', password: STRONG });
    expect(localStorage.getItem('mm_remember_email')).toBe('ana@example.com');
  });

  it('prefills the remembered e-mail and forgets it when unchecked', () => {
    localStorage.setItem('mm_remember_email', 'ana@example.com');
    publicRender(<LoginPage onSwitch={jest.fn()} onForgot={jest.fn()} />);
    expect(screen.getByLabelText(tr('app.auth.login.emailLabel'))).toHaveValue('ana@example.com');
    fireEvent.click(screen.getByRole('checkbox', { name: tr('app.auth.login.remember') }));
    expect(localStorage.getItem('mm_remember_email')).toBeNull();
  });

  it('translates known errors and shows the rest', async () => {
    const login = jest.spyOn(authApi, 'login');
    publicRender(<LoginPage onSwitch={jest.fn()} onForgot={jest.fn()} />);
    fill();
    const submit = screen.getByRole('button', { name: tr('app.auth.login.submit') });
    login.mockRejectedValueOnce(new ApiError('x', 401, 'INVALID_CREDENTIALS'));
    fireEvent.click(submit);
    expect(await screen.findByText(tr('app.auth.error.invalidCredentials'))).toBeInTheDocument();
    login.mockRejectedValueOnce(new Error('Servidor caído'));
    fireEvent.click(submit);
    expect(await screen.findByText('Servidor caído')).toBeInTheDocument();
    login.mockRejectedValueOnce('raro');
    fireEvent.click(submit);
    expect(await screen.findByText(tr('app.auth.error.generic'))).toBeInTheDocument();
  });

  it('offers to resend the verification e-mail', async () => {
    jest.spyOn(authApi, 'login').mockRejectedValue(new ApiError('x', 403, 'EMAIL_NOT_VERIFIED'));
    const resend = jest
      .spyOn(authApi, 'resendVerification')
      .mockRejectedValue(new Error('ignored'));
    publicRender(<LoginPage onSwitch={jest.fn()} onForgot={jest.fn()} />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: tr('app.auth.login.submit') }));
    fireEvent.click(await screen.findByRole('button', { name: tr('app.auth.verify.resend') }));
    expect(await screen.findByText(tr('app.auth.verify.resentSub'))).toBeInTheDocument();
    expect(resend).toHaveBeenCalledWith('ana@example.com', 'es');
  });

  it('signs in with Google and reports Google errors', async () => {
    const google = jest
      .spyOn(authApi, 'googleLogin')
      .mockRejectedValueOnce(new ApiError('x', 401, 'GOOGLE_AUTH_FAILED'));
    const onSuccess = jest.fn();
    publicRender(<LoginPage onSwitch={jest.fn()} onForgot={jest.fn()} onSuccess={onSuccess} />);
    fireEvent.click(screen.getByRole('button', { name: tr('app.auth.login.google') }));
    expect(await screen.findByText(tr('app.auth.error.google'))).toBeInTheDocument();
    google.mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r', user: f.user() });
    fireEvent.click(screen.getByRole('button', { name: tr('app.auth.login.google') }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
  });
});

// ─── Register ────────────────────────────────────────────────────────────────

describe('RegisterPage', () => {
  it('registers with a strong password and shows the next step', async () => {
    const register = jest.spyOn(authApi, 'register').mockResolvedValue({ message: 'ok' });
    const onSwitch = jest.fn();
    publicRender(<RegisterPage onSwitch={onSwitch} />);
    expect(
      screen.getAllByRole('link', { name: tr('app.auth.register.legal.terms') })[0]
    ).toHaveAttribute('href', '/terms');
    expect(
      screen.getAllByRole('link', { name: tr('app.auth.register.legal.privacy') })[0]
    ).toHaveAttribute('href', '/privacy');
    fireEvent.click(screen.getByRole('checkbox', { name: tr('app.auth.register.age') }));
    fireEvent.change(screen.getByLabelText(tr('app.auth.register.name')), {
      target: { value: 'Ana' },
    });
    fireEvent.change(screen.getByLabelText(tr('app.auth.register.email')), {
      target: { value: 'ana@example.com' },
    });
    fireEvent.change(screen.getByLabelText(tr('app.auth.register.password')), {
      target: { value: 'abc' },
    });
    expect(screen.getByText(new RegExp(tr('app.password.rule.length')))).toBeInTheDocument();
    const form = screen
      .getByRole('button', { name: tr('app.auth.register.submit') })
      .closest('form')!;
    fireEvent.submit(form);
    expect(await screen.findByRole('alert')).toHaveTextContent(tr('app.password.rule.upper'));
    fireEvent.change(screen.getByLabelText(tr('app.auth.register.password')), {
      target: { value: STRONG },
    });
    expect(screen.getByText(tr('app.auth.register.passwordOk'))).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(tr('app.auth.register.confirmPassword')), {
      target: { value: 'otra' },
    });
    expect(screen.getAllByText(new RegExp(tr('app.auth.register.mismatch')))).toHaveLength(1);
    fireEvent.submit(form);
    expect(await screen.findByRole('alert')).toHaveTextContent(tr('app.auth.register.mismatch'));
    fireEvent.change(screen.getByLabelText(tr('app.auth.register.confirmPassword')), {
      target: { value: STRONG },
    });
    fireEvent.submit(form);
    expect(await screen.findByText(tr('app.auth.register.verify.title'))).toBeInTheDocument();
    expect(register).toHaveBeenCalledWith({
      email: 'ana@example.com',
      password: STRONG,
      name: 'Ana',
      locale: 'es',
    });
    fireEvent.click(screen.getByRole('button', { name: tr('app.auth.register.verify.goLogin') }));
    expect(onSwitch).toHaveBeenCalled();
  });

  it('shows API errors and Google errors', async () => {
    jest
      .spyOn(authApi, 'register')
      .mockRejectedValueOnce(new Error('E-mail en uso'))
      .mockRejectedValueOnce('x');
    jest
      .spyOn(authApi, 'googleLogin')
      .mockRejectedValueOnce(new Error('no'))
      .mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r', user: f.user() });
    publicRender(<RegisterPage onSwitch={jest.fn()} />);
    fireEvent.change(screen.getByLabelText(tr('app.auth.register.password')), {
      target: { value: STRONG },
    });
    fireEvent.change(screen.getByLabelText(tr('app.auth.register.confirmPassword')), {
      target: { value: STRONG },
    });
    // Without the age statement the account cannot be created.
    const submit = screen.getByRole('button', { name: tr('app.auth.register.submit') });
    expect(submit).toBeDisabled();
    fireEvent.submit(submit.closest('form')!);
    expect(authApi.register).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('checkbox', { name: tr('app.auth.register.age') }));
    fireEvent.submit(
      screen.getByRole('button', { name: tr('app.auth.register.submit') }).closest('form')!
    );
    expect(await screen.findByText('E-mail en uso')).toBeInTheDocument();
    fireEvent.submit(
      screen.getByRole('button', { name: tr('app.auth.register.submit') }).closest('form')!
    );
    expect(await screen.findByText(tr('app.auth.register.error'))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: tr('app.auth.register.google') }));
    expect(await screen.findByText(tr('app.auth.error.google'))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: tr('app.auth.register.google') }));
    await waitFor(() => expect(localStorage.getItem('mm_token')).toBe('a'));
  });
});

// ─── Password reset ──────────────────────────────────────────────────────────

describe('ForgotPasswordPage', () => {
  it('requests the e-mail and goes back', async () => {
    const request = jest
      .spyOn(authApi, 'requestPasswordReset')
      .mockResolvedValue({ message: 'ok' });
    const onBack = jest.fn();
    publicRender(<ForgotPasswordPage onBack={onBack} />);
    fireEvent.change(screen.getByLabelText(tr('app.auth.forgot.email')), {
      target: { value: 'ana@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: tr('app.auth.forgot.submit') }));
    expect(await screen.findByText(tr('app.auth.forgot.success.title'))).toBeInTheDocument();
    expect(request).toHaveBeenCalledWith('ana@example.com', 'es');
    fireEvent.click(screen.getByRole('button', { name: tr('app.auth.forgot.backToLogin') }));
    expect(onBack).toHaveBeenCalled();
  });

  it('shows rate limits and other errors', async () => {
    jest
      .spyOn(authApi, 'requestPasswordReset')
      .mockRejectedValueOnce(new ApiError('x', 429, 'RATE_LIMITED'))
      .mockRejectedValueOnce('x');
    const onBack = jest.fn();
    publicRender(<ForgotPasswordPage onBack={onBack} />);
    const form = screen
      .getByRole('button', { name: tr('app.auth.forgot.submit') })
      .closest('form')!;
    fireEvent.submit(form);
    expect(await screen.findByText(tr('app.auth.error.rateLimited'))).toBeInTheDocument();
    fireEvent.submit(form);
    expect(await screen.findByText(tr('app.auth.error.generic'))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: tr('app.auth.forgot.backToLogin') }));
    expect(onBack).toHaveBeenCalled();
  });
});

describe('ResetPasswordPage', () => {
  const renderReset = () =>
    publicRender(
      <Routes>
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/login" element={<p>login page</p>} />
      </Routes>,
      '/reset-password?token=tok'
    );

  it('sets a new password with the token of the link', async () => {
    const reset = jest.spyOn(authApi, 'resetPassword').mockResolvedValue({ message: 'ok' });
    renderReset();
    const submit = screen.getByRole('button', { name: tr('app.auth.reset.submit') });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText(tr('app.auth.reset.password')), {
      target: { value: STRONG },
    });
    fireEvent.change(screen.getByLabelText(tr('app.auth.reset.confirm')), {
      target: { value: 'x' },
    });
    expect(screen.getByText(tr('app.auth.reset.mismatch'))).toBeInTheDocument();
    fireEvent.submit(submit.closest('form')!);
    expect(reset).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(tr('app.auth.reset.confirm')), {
      target: { value: STRONG },
    });
    fireEvent.click(submit);
    expect(await screen.findByText(tr('app.auth.reset.success.title'))).toBeInTheDocument();
    expect(reset).toHaveBeenCalledWith('tok', STRONG);
    fireEvent.click(screen.getByRole('button', { name: tr('app.auth.reset.goLogin') }));
    expect(screen.getByText('login page')).toBeInTheDocument();
  });

  it('shows how strong the new password is and when the confirmation matches', () => {
    renderReset();
    const password = screen.getByLabelText(tr('app.auth.reset.password'));
    expect(screen.queryByText(tr('app.auth.reset.strength.weak'))).toBeNull();
    fireEvent.change(password, { target: { value: 'abc' } });
    expect(screen.getByText(tr('app.auth.reset.strength.weak'))).toBeInTheDocument();
    fireEvent.change(password, { target: { value: 'Abcdefg1' } });
    expect(screen.getByText(tr('app.auth.reset.strength.medium'))).toBeInTheDocument();
    fireEvent.change(password, { target: { value: STRONG } });
    expect(screen.getByText(tr('app.auth.reset.strength.strong'))).toBeInTheDocument();
    expect(screen.queryByText(tr('app.auth.reset.match'))).toBeNull();
    fireEvent.change(screen.getByLabelText(tr('app.auth.reset.confirm')), {
      target: { value: STRONG },
    });
    expect(screen.getByText(tr('app.auth.reset.match'))).toBeInTheDocument();
  });

  it('shows errors and links back to login', async () => {
    jest.spyOn(authApi, 'resetPassword').mockRejectedValue(new Error('Enlace caducado'));
    renderReset();
    fireEvent.change(screen.getByLabelText(tr('app.auth.reset.password')), {
      target: { value: STRONG },
    });
    fireEvent.change(screen.getByLabelText(tr('app.auth.reset.confirm')), {
      target: { value: STRONG },
    });
    fireEvent.click(screen.getByRole('button', { name: tr('app.auth.reset.submit') }));
    expect(await screen.findByText('Enlace caducado')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: tr('app.auth.reset.goLogin') }));
    expect(screen.getByText('login page')).toBeInTheDocument();
  });

  it('works without a token in the link', async () => {
    jest.spyOn(authApi, 'resetPassword').mockResolvedValue({ message: 'ok' });
    publicRender(<ResetPasswordPage />, '/reset-password');
    fireEvent.change(screen.getByLabelText(tr('app.auth.reset.password')), {
      target: { value: STRONG },
    });
    fireEvent.change(screen.getByLabelText(tr('app.auth.reset.confirm')), {
      target: { value: STRONG },
    });
    fireEvent.click(screen.getByRole('button', { name: tr('app.auth.reset.submit') }));
    await waitFor(() => expect(authApi.resetPassword).toHaveBeenCalledWith('', STRONG));
  });
});

// ─── Verification ────────────────────────────────────────────────────────────

describe('VerifyEmailPage', () => {
  const renderVerify = (route: string) =>
    publicRender(
      <Routes>
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/login" element={<p>login page</p>} />
      </Routes>,
      route
    );

  it('verifies the token and goes to login', async () => {
    jest.spyOn(authApi, 'verifyEmail').mockResolvedValue({ message: 'ok' });
    renderVerify('/verify-email?token=abc');
    fireEvent.click(await screen.findByRole('button', { name: tr('app.auth.login.submit') }));
    expect(screen.getByText('login page')).toBeInTheDocument();
  });

  it('lets the user ask for a new link when it expired', async () => {
    jest
      .spyOn(authApi, 'verifyEmail')
      .mockRejectedValue(new ApiError('Caducado', 400, 'TOKEN_EXPIRED'));
    const resend = jest
      .spyOn(authApi, 'resendVerification')
      .mockRejectedValueOnce(new Error('Demasiados intentos'))
      .mockResolvedValue({ message: 'ok' });
    renderVerify('/verify-email?token=abc');
    expect(await screen.findByText('Caducado')).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(tr('app.auth.login.email')), {
      target: { value: 'ana@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: tr('app.auth.verify.resend') }));
    expect(await screen.findByText('Demasiados intentos')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: tr('app.auth.verify.resend') }));
    expect(await screen.findByText(tr('app.auth.verify.resent'))).toBeInTheDocument();
    expect(resend).toHaveBeenCalledWith('ana@example.com', 'es');
  });

  it('handles missing tokens and unexpected errors', async () => {
    renderVerify('/verify-email');
    expect(screen.getByText(tr('app.auth.verify.invalid'))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: tr('app.auth.verify.back') }));
    expect(screen.getByText('login page')).toBeInTheDocument();
  });

  it('falls back to a generic message', async () => {
    jest.spyOn(authApi, 'verifyEmail').mockRejectedValue('x');
    jest.spyOn(authApi, 'resendVerification').mockRejectedValue('x');
    renderVerify('/verify-email?token=abc');
    expect(await screen.findByText(tr('app.auth.verify.invalid'))).toBeInTheDocument();
  });
});

// ─── Static pages and auth page ──────────────────────────────────────────────

describe('static pages', () => {
  /** The legal pages inside a small app, starting at `route`. */
  const legalApp = (route: string) =>
    publicRender(
      <Routes>
        <Route path="/" element={<p>inicio</p>} />
        <Route path="/pricing" element={<Link to="/terms">ver condiciones</Link>} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPolicyPage />} />
      </Routes>,
      route
    );
  const back = () => fireEvent.click(screen.getByRole('button', { name: tr('app.privacy.back') }));

  it('go back to the previous screen of the app', () => {
    legalApp('/pricing');
    fireEvent.click(screen.getByRole('link', { name: 'ver condiciones' }));
    expect(screen.getByText(tr('terms.s5.title'))).toBeInTheDocument();
    expect(screen.getByText(tr('terms.s12.title'))).toBeInTheDocument();
    back();
    expect(screen.getByRole('link', { name: 'ver condiciones' })).toBeInTheDocument();
  });

  it('go home when they were opened directly (new tab or external link)', () => {
    const { unmount } = legalApp('/terms');
    back();
    expect(screen.getByText('inicio')).toBeInTheDocument();
    unmount();
    legalApp('/privacy');
    expect(screen.getByText(tr('app.privacy.title'))).toBeInTheDocument();
    // Every item of the lists is rendered, the last ones included.
    for (const key of ['s2.item20', 's4.item11', 's5.item10', 's6.item10', 's8.item7'])
      expect(screen.getByText(tr(`app.privacy.${key}`))).toBeInTheDocument();
    expect(screen.getByText(tr('app.privacy.updated'))).toHaveTextContent('4 de diciembre de 2026');
    back();
    expect(screen.getByText('inicio')).toBeInTheDocument();
  });

  it('opens the register form from the pricing link', () => {
    publicRender(<AuthPage />, '/login?mode=register');
    expect(
      screen.getByRole('button', { name: tr('app.auth.register.submit') })
    ).toBeInTheDocument();
  });

  it('opens the password reset from the "you already have an account" e-mail', () => {
    publicRender(<AuthPage />, '/login?mode=forgot');
    expect(screen.getByText(tr('app.auth.forgot.title'))).toBeInTheDocument();
  });

  it('links to the prices on the web but not in the store apps', () => {
    const { unmount } = publicRender(<AuthPage />);
    expect(screen.getByRole('link', { name: tr('pricing.link') })).toBeInTheDocument();
    unmount();
    jest.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    publicRender(<AuthPage />);
    expect(screen.queryByRole('link', { name: tr('pricing.link') })).toBeNull();
    expect(screen.getByRole('link', { name: tr('app.privacy.link') })).toBeInTheDocument();
  });
});

// ─── Profile ─────────────────────────────────────────────────────────────────

describe('ProfilePage', () => {
  function setup(user = f.user(), api = createFakeApi(), plan = false) {
    const onClose = jest.fn();
    const onOpenSettings = jest.fn();
    const onOpenPlan = jest.fn();
    const view = renderWithProviders(
      <ProfilePage onClose={onClose} onOpenSettings={onOpenSettings} onOpenPlan={onOpenPlan} />,
      { api, finances: false, user, plan }
    );
    return { ...view, onClose, onOpenSettings, onOpenPlan };
  }
  const openDeletion = () => {
    fireEvent.click(
      screen.getByRole('button', { name: new RegExp(tr('app.profile.deleteAccount.button')) })
    );
    return screen.getByRole('dialog', { name: tr('app.profile.deleteAccount.modal.title') });
  };
  const confirmButton = (dialog: HTMLElement) =>
    within(dialog).getByRole('button', { name: tr('app.profile.deleteAccount.modal.confirm') });
  const openPasswordSection = (label = tr('app.profile.password.change')) =>
    fireEvent.click(screen.getByRole('button', { name: label, expanded: false }));
  const avatarButton = (emoji: string) =>
    screen.getByRole('button', { name: tr('app.profile.avatar.preset', { emoji }) });
  const passwordForm = () => document.querySelector('form.profile-password-form')!;

  it('shows the identity with the email locked, and no picture upload or code', () => {
    const { onClose } = setup(f.user({ name: 'Ana', email: 'ana@example.com' }));
    const panel = screen.getByRole('dialog', { name: tr('app.profile.title') });
    expect(within(panel).getAllByText('Ana')).toHaveLength(2);
    expect(within(panel).getByText('ana@example.com')).toBeInTheDocument();
    expect(within(panel).getByTitle(tr('app.profile.email.locked'))).toBeInTheDocument();
    // No avatar saved: the default emoji, and none of the choices is marked.
    expect(panel.querySelector('.profile-avatar-lg')).toHaveTextContent(DEFAULT_AVATAR);
    expect(panel.querySelector('input[type="file"]')).toBeNull();
    expect(panel.querySelector('img')).toBeNull();
    expect(within(panel).queryByRole('textbox')).toBeNull();
    for (const emoji of AVATAR_CHOICES) {
      expect(avatarButton(emoji)).toHaveAttribute('aria-pressed', 'false');
    }
    // Without a known plan there is no plan row.
    expect(screen.queryByText(tr('app.profile.plan.label'))).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: tr('app.common.close') }));
    expect(onClose).toHaveBeenCalled();
  });

  it('renames the user in place', async () => {
    const update = jest
      .spyOn(authApi, 'updateName')
      .mockResolvedValueOnce({ name: 'Ana María' })
      .mockRejectedValueOnce('x');
    setup();
    const edit = screen.getByRole('button', { name: tr('app.profile.name.edit') });
    fireEvent.click(edit);
    const input = screen.getByRole('textbox', { name: tr('app.profile.name.label') });
    expect(input).toHaveFocus();
    const save = screen.getByRole('button', { name: tr('app.profile.name.save') });
    expect(save).toBeDisabled();
    // Cancelling drops the change and gives the focus back to the pencil.
    fireEvent.change(input, { target: { value: 'Borrador' } });
    fireEvent.click(screen.getByRole('button', { name: tr('app.common.cancel') }));
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByRole('button', { name: tr('app.profile.name.edit') })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: tr('app.profile.name.edit') }));
    expect(screen.getByRole('textbox', { name: tr('app.profile.name.label') })).toHaveValue(
      f.user().name
    );
    fireEvent.change(screen.getByRole('textbox', { name: tr('app.profile.name.label') }), {
      target: { value: ' Ana María ' },
    });
    fireEvent.click(screen.getByRole('button', { name: tr('app.profile.name.save') }));
    expect(await screen.findByText(tr('app.profile.name.saved'))).toBeInTheDocument();
    expect(update).toHaveBeenCalledWith('Ana María');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getAllByText('Ana María')).toHaveLength(2);
    // A failed save keeps the form open with the error.
    fireEvent.click(screen.getByRole('button', { name: tr('app.profile.name.edit') }));
    expect(screen.queryByText(tr('app.profile.name.saved'))).toBeNull();
    fireEvent.change(screen.getByRole('textbox', { name: tr('app.profile.name.label') }), {
      target: { value: 'Otra' },
    });
    fireEvent.click(screen.getByRole('button', { name: tr('app.profile.name.save') }));
    expect(await screen.findByText(tr('app.profile.name.error'))).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: tr('app.profile.name.label') })).toBeInTheDocument();
  });

  it('changes the password after validating it', async () => {
    const update = jest
      .spyOn(authApi, 'updatePassword')
      .mockResolvedValueOnce({ message: 'ok', accessToken: 'a2', refreshToken: 'r2' })
      .mockRejectedValueOnce(new Error('Contraseña actual incorrecta'));
    setup();
    openPasswordSection();
    const form = passwordForm();
    fireEvent.change(screen.getByLabelText(tr('app.profile.password.current')), {
      target: { value: 'old' },
    });
    fireEvent.change(screen.getByLabelText(tr('app.profile.password.new')), {
      target: { value: 'weak' },
    });
    fireEvent.submit(form);
    expect(await screen.findByRole('alert')).toHaveTextContent(tr('app.password.rule.length'));
    fireEvent.change(screen.getByLabelText(tr('app.profile.password.new')), {
      target: { value: STRONG },
    });
    fireEvent.change(screen.getByLabelText(tr('app.profile.password.confirm')), {
      target: { value: 'otra' },
    });
    expect(screen.getByText(tr('app.profile.password.noMatch'))).toBeInTheDocument();
    fireEvent.submit(form);
    expect(await screen.findByRole('alert')).toHaveTextContent(tr('app.profile.password.mismatch'));
    fireEvent.change(screen.getByLabelText(tr('app.profile.password.confirm')), {
      target: { value: STRONG },
    });
    fireEvent.submit(form);
    expect(await screen.findByText(tr('app.profile.password.saved'))).toBeInTheDocument();
    expect(update).toHaveBeenCalledWith('old', STRONG);
    expect(screen.getByLabelText(tr('app.profile.password.new'))).toHaveValue('');
    fireEvent.change(screen.getByLabelText(tr('app.profile.password.new')), {
      target: { value: STRONG },
    });
    fireEvent.change(screen.getByLabelText(tr('app.profile.password.confirm')), {
      target: { value: STRONG },
    });
    fireEvent.submit(form);
    expect(await screen.findByText('Contraseña actual incorrecta')).toBeInTheDocument();
  });

  it('marks the current password field when the API says it is wrong, without signing out', async () => {
    const update = jest
      .spyOn(authApi, 'updatePassword')
      .mockRejectedValueOnce(
        new ApiError('La contraseña actual es incorrecta.', 403, 'WRONG_PASSWORD')
      )
      .mockResolvedValueOnce({ message: 'ok', accessToken: 'a2', refreshToken: 'r2' });
    setup();
    openPasswordSection();
    const current = screen.getByLabelText(tr('app.profile.password.current'));
    fireEvent.change(current, { target: { value: 'wrong' } });
    fireEvent.change(screen.getByLabelText(tr('app.profile.password.new')), {
      target: { value: STRONG },
    });
    fireEvent.change(screen.getByLabelText(tr('app.profile.password.confirm')), {
      target: { value: STRONG },
    });
    fireEvent.submit(passwordForm());
    const error = await screen.findByText(tr('app.profile.password.wrongCurrent'));
    expect(error).toHaveAttribute('id', 'profile-current-password-error');
    expect(current).toHaveAttribute('aria-invalid', 'true');
    expect(current).toHaveAttribute('aria-describedby', 'profile-current-password-error');
    // Only the field explains the error; the form keeps the user signed in.
    expect(screen.queryByText(tr('app.profile.password.error'))).toBeNull();
    expect(screen.queryByText('La contraseña actual es incorrecta.')).toBeNull();
    fireEvent.change(current, { target: { value: 'right' } });
    expect(screen.queryByText(tr('app.profile.password.wrongCurrent'))).toBeNull();
    expect(current).not.toHaveAttribute('aria-invalid');
    fireEvent.submit(passwordForm());
    expect(await screen.findByText(tr('app.profile.password.saved'))).toBeInTheDocument();
    expect(update).toHaveBeenLastCalledWith('right', STRONG);
  });

  it('lets Google accounts set a first password', async () => {
    const update = jest
      .spyOn(authApi, 'updatePassword')
      .mockResolvedValue({ message: 'ok', accessToken: 'a2', refreshToken: 'r2' });
    setup(f.user({ hasPassword: false }));
    expect(screen.getByText(tr('app.profile.password.none'))).toBeInTheDocument();
    openPasswordSection(tr('app.profile.password.create'));
    expect(screen.getByText(tr('app.profile.password.setFirst'))).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(tr('app.profile.password.new')), {
      target: { value: STRONG },
    });
    fireEvent.change(screen.getByLabelText(tr('app.profile.password.confirm')), {
      target: { value: STRONG },
    });
    fireEvent.submit(passwordForm());
    await waitFor(() => expect(update).toHaveBeenCalledWith(undefined, STRONG));
  });

  it('saves the avatar as soon as it is picked', async () => {
    let answer: (value: { avatar: string | null }) => void = () => undefined;
    const update = jest.spyOn(authApi, 'updateAvatar').mockImplementation(
      (avatar) =>
        new Promise((resolve) => {
          answer = resolve;
          void avatar;
        })
    );
    setup();
    fireEvent.click(avatarButton('🦊'));
    expect(update).toHaveBeenCalledWith('🦊');
    // Shown as chosen while it saves; another click waits for the answer.
    expect(avatarButton('🦊')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(avatarButton('🐼'));
    expect(update).toHaveBeenCalledTimes(1);
    await act(async () => answer({ avatar: '🦊' }));
    expect(await screen.findByRole('status')).toHaveTextContent(tr('app.profile.avatar.saved'));
    expect(document.querySelector('.profile-avatar-lg')).toHaveTextContent('🦊');
    // The one already saved is not sent again.
    fireEvent.click(avatarButton('🦊'));
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('reports a failed save and goes back to the saved avatar', async () => {
    jest.spyOn(authApi, 'updateAvatar').mockRejectedValue(new Error('Sin conexión'));
    setup(f.user({ avatar: '🦉' }));
    fireEvent.click(avatarButton('🐼'));
    expect(await screen.findByText('Sin conexión')).toBeInTheDocument();
    expect(avatarButton('🐼')).toHaveAttribute('aria-pressed', 'false');
    expect(avatarButton('🦉')).toHaveAttribute('aria-pressed', 'true');
  });

  it('keeps showing a saved avatar that is no longer offered', () => {
    setup(f.user({ avatar: '🤖' }));
    const saved = avatarButton('🤖');
    expect(saved).toHaveAttribute('aria-pressed', 'true');
    expect(saved).toHaveAttribute('tabindex', '0');
    expect(document.querySelector('.profile-avatar-lg')).toHaveTextContent('🤖');
  });

  it('moves through the avatar grid with the arrows, Home and End', () => {
    setup();
    const all = () =>
      within(screen.getByRole('group', { name: tr('app.profile.avatar.label') })).getAllByRole(
        'button'
      );
    const [first] = all();
    // One Tab stop: the first one while none is chosen.
    expect(all().filter((b) => b.tabIndex === 0)).toEqual([first]);
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(all()[1]).toHaveFocus();
    expect(all()[1]).toHaveAttribute('tabindex', '0');
    fireEvent.keyDown(all()[1], { key: 'ArrowDown' });
    expect(all()[9]).toHaveFocus();
    fireEvent.keyDown(all()[9], { key: 'ArrowUp' });
    expect(all()[1]).toHaveFocus();
    fireEvent.keyDown(all()[1], { key: 'ArrowLeft' });
    fireEvent.keyDown(all()[0], { key: 'ArrowLeft' });
    expect(all()[0]).toHaveFocus();
    fireEvent.keyDown(all()[0], { key: 'End' });
    expect(all()[AVATAR_CHOICES.length - 1]).toHaveFocus();
    fireEvent.keyDown(all()[AVATAR_CHOICES.length - 1], { key: 'ArrowDown' });
    expect(all()[AVATAR_CHOICES.length - 1]).toHaveFocus();
    fireEvent.keyDown(all()[AVATAR_CHOICES.length - 1], { key: 'Home' });
    expect(all()[0]).toHaveFocus();
    // Other keys are left to the button (Enter and Space pick it).
    fireEvent.keyDown(all()[0], { key: 'a' });
    expect(all()[0]).toHaveFocus();
  });

  it('shows the plan and links to the plan, the settings and signing out', async () => {
    const api = createFakeApi();
    const { onOpenPlan, onOpenSettings } = setup(f.user(), api, true);
    expect(await screen.findByText(tr('app.profile.plan.label'))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: tr('app.profile.plan.open') }));
    expect(onOpenPlan).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: tr('app.profile.settings.title') }));
    expect(onOpenSettings).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: tr('app.profile.logout') }));
    await waitFor(() => expect(localStorage.getItem('mm_token')).toBeNull());
  });

  it('shows the free plan', async () => {
    const api = createFakeApi();
    api.billingApi.get.mockResolvedValue(f.billing({ plan: 'free' }));
    setup(f.user(), api, true);
    expect(await screen.findByText(tr('billing.free'))).toBeInTheDocument();
  });

  it('folds the password form in and out', () => {
    setup();
    expect(passwordForm()).toBeNull();
    openPasswordSection();
    const toggle = screen.getByRole('button', { name: tr('app.profile.password.change') });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(passwordForm()).not.toBeNull();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(passwordForm()).toBeNull();
  });

  it('deletes the account after confirming', async () => {
    const { api, onClose } = setup(f.user({ avatar: '🦊' }));
    api.authApi.deleteAccount
      .mockRejectedValueOnce(new Error('No se pudo borrar'))
      .mockRejectedValueOnce('x');
    fireEvent.click(
      screen.getByRole('button', { name: new RegExp(tr('app.profile.deleteAccount.button')) })
    );
    const dialog = screen.getByRole('dialog', {
      name: tr('app.profile.deleteAccount.modal.title'),
    });
    // Escape closes only the confirmation, not the profile.
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole('button', { name: new RegExp(tr('app.profile.deleteAccount.button')) })
    );
    const current = () =>
      screen.getByRole('dialog', { name: tr('app.profile.deleteAccount.modal.title') });
    const confirm = () => fireEvent.click(confirmButton(current()));
    // The current password is required before anything is sent.
    expect(confirmButton(current())).toBeDisabled();
    fireEvent.change(within(current()).getByLabelText(tr('app.profile.deleteAccount.password')), {
      target: { value: STRONG },
    });
    confirm();
    expect(api.authApi.deleteAccount).toHaveBeenCalledWith({ password: STRONG });
    expect(await screen.findByText('No se pudo borrar')).toBeInTheDocument();
    confirm();
    expect(await screen.findByText(tr('app.profile.deleteAccount.error'))).toBeInTheDocument();
    confirm();
    await waitFor(() => expect(localStorage.getItem('mm_token')).toBeNull());
    expect(dialog).toBeDefined();
    await act(async () => undefined);
  });

  it('confirms a Google-only account with Google, or directly after a recent sign-in', async () => {
    const { api } = setup(f.user({ hasPassword: false }));
    api.authApi.deleteAccount.mockRejectedValueOnce(
      new ApiError('Vuelve a iniciar sesión', 403, 'REAUTH_REQUIRED')
    );
    const dialog = openDeletion();
    expect(within(dialog).queryByLabelText(tr('app.profile.deleteAccount.password'))).toBeNull();
    expect(within(dialog).getByText(tr('app.profile.deleteAccount.google'))).toBeInTheDocument();
    fireEvent.click(confirmButton(dialog));
    expect(api.authApi.deleteAccount).toHaveBeenCalledWith({});
    expect(await within(dialog).findByText('Vuelve a iniciar sesión')).toBeInTheDocument();
    const googleMock = (await import('@react-oauth/google')) as unknown as {
      googleMock: { fail: boolean };
    };
    googleMock.googleMock.fail = true;
    fireEvent.click(
      within(dialog).getByRole('button', { name: tr('app.profile.deleteAccount.googleConfirm') })
    );
    expect(await within(dialog).findByText(tr('app.auth.error.google'))).toBeInTheDocument();
    googleMock.googleMock.fail = false;
    fireEvent.click(
      within(dialog).getByRole('button', { name: tr('app.profile.deleteAccount.googleConfirm') })
    );
    await waitFor(() =>
      expect(api.authApi.deleteAccount).toHaveBeenLastCalledWith({ googleToken: 'mock-token' })
    );
    await waitFor(() => expect(localStorage.getItem('mm_token')).toBeNull());
  });

  it('warns about an active Google Play subscription and asks to confirm it is cancelled', async () => {
    const api = createFakeApi();
    api.billingApi.get.mockResolvedValue(
      f.billing({
        subscription: {
          ...f.billing().subscription,
          status: 'active',
          source: 'google',
          trialEndsAt: null,
        },
      })
    );
    setup(f.user(), api, true);
    const dialog = openDeletion();
    expect(
      await within(dialog).findByText(tr('app.profile.deleteAccount.play.warning'))
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('link', { name: tr('app.profile.deleteAccount.play.link') })
    ).toHaveAttribute('href', 'https://play.google.com/store/account/subscriptions');
    fireEvent.change(within(dialog).getByLabelText(tr('app.profile.deleteAccount.password')), {
      target: { value: STRONG },
    });
    expect(confirmButton(dialog)).toBeDisabled();
    fireEvent.click(within(dialog).getByLabelText(tr('app.profile.deleteAccount.play.confirm')));
    fireEvent.click(confirmButton(dialog));
    expect(api.authApi.deleteAccount).toHaveBeenCalledWith({
      password: STRONG,
      confirmPlayCancelled: true,
    });
    await waitFor(() => expect(localStorage.getItem('mm_token')).toBeNull());
  });

  it('shows the Google Play notice when the API reports a subscription the app did not know', async () => {
    const { api } = setup(f.user({ hasPassword: false }));
    api.authApi.deleteAccount.mockRejectedValueOnce(
      new ApiError('Google Play', 409, 'PLAY_SUBSCRIPTION_ACTIVE')
    );
    const dialog = openDeletion();
    fireEvent.click(confirmButton(dialog));
    expect(
      await within(dialog).findByText(tr('app.profile.deleteAccount.play.warning'))
    ).toBeInTheDocument();
    // No duplicated error text, and Google stays hidden until the box is ticked.
    expect(within(dialog).queryByText('Google Play')).toBeNull();
    expect(
      within(dialog).queryByRole('button', { name: tr('app.profile.deleteAccount.googleConfirm') })
    ).toBeNull();
    fireEvent.click(within(dialog).getByLabelText(tr('app.profile.deleteAccount.play.confirm')));
    fireEvent.click(
      within(dialog).getByRole('button', { name: tr('app.profile.deleteAccount.googleConfirm') })
    );
    await waitFor(() =>
      expect(api.authApi.deleteAccount).toHaveBeenLastCalledWith({
        googleToken: 'mock-token',
        confirmPlayCancelled: true,
      })
    );
  });

  it('cancels the account deletion', () => {
    setup();
    fireEvent.click(
      screen.getByRole('button', { name: new RegExp(tr('app.profile.deleteAccount.button')) })
    );
    fireEvent.click(
      screen.getByRole('button', { name: tr('app.profile.deleteAccount.modal.cancel') })
    );
    expect(
      screen.queryByRole('dialog', { name: tr('app.profile.deleteAccount.modal.title') })
    ).toBeNull();
  });
});
