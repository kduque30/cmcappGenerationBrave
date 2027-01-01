import { SessionService } from './session.service';

describe('SessionService', () => {
  let service: SessionService;

  beforeEach(() => {
    jest.useFakeTimers();
    service = new SessionService();
  });

  afterEach(() => {
    service.clear();
    jest.useRealTimers();
  });

  it('starts without a session', () => {
    expect(service.session()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('exposes all session fields through a readonly signal', () => {
    service.start({ accessToken: 'access', refreshToken: 'refresh', expiresIn: 3600 });

    expect(service.session()).toStrictEqual({
      accessToken: 'access',
      refreshToken: 'refresh',
      expiresIn: 3600,
    });
    expect(service.isAuthenticated()).toBe(true);
    expect('set' in service.session).toBe(false);
    expect('update' in service.session).toBe(false);
  });

  it('clears the complete session and derived authentication state', () => {
    service.start({ accessToken: 'access', refreshToken: 'refresh', expiresIn: 3600 });
    expect(service.isAuthenticated()).toBe(true);

    service.clear();

    expect(service.session()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('expires exactly after the received number of seconds', () => {
    service.start({ accessToken: 'access', refreshToken: 'refresh', expiresIn: 2 });
    jest.advanceTimersByTime(1999);
    expect(service.isAuthenticated()).toBe(true);
    jest.advanceTimersByTime(1);
    expect(service.session()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('rejects an expired session even when the timer has not run', () => {
    jest.setSystemTime(0);
    service.start({ accessToken: 'access', refreshToken: 'refresh', expiresIn: 2 });
    jest.setSystemTime(2000);
    expect(service.getValidSession()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('cancels the previous timer when a new session starts', () => {
    service.start({ accessToken: 'old', refreshToken: 'old', expiresIn: 1 });
    jest.advanceTimersByTime(500);
    service.start({ accessToken: 'new', refreshToken: 'new', expiresIn: 2 });
    jest.advanceTimersByTime(500);
    expect(service.session()?.accessToken).toBe('new');
    jest.advanceTimersByTime(1500);
    expect(service.session()).toBeNull();
  });

  it.each([0, -1, NaN, Infinity])('does not start an invalid lifetime: %s', (expiresIn) => {
    service.start({ accessToken: 'access', refreshToken: 'refresh', expiresIn });
    expect(service.session()).toBeNull();
  });
});
