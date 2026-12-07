jest.mock('@ringcentral-integration/next-core', () => ({
  delegate:
    () =>
      (_target: any, _key: string, descriptor: PropertyDescriptor) =>
        descriptor,
  fromWatchValue: jest.fn(),
  injectable: () => (target: any) => target,
  optional: () => () => undefined,
  PortManager: class {},
  RcModule: class {},
  RouterPlugin: class {},
  takeUntilAppDestroy: (source: any) => source,
}));

jest.mock('@ringcentral-integration/micro-core/src/app/services', () => ({
  Brand: class {},
  Locale: class {},
}));

import { Analytics } from 'src/app/services/Analytics/Analytics';

function createAnalytics() {
  const analyticsBrowser = {
    identify: jest.fn(),
    group: jest.fn(),
    reset: jest.fn(),
  };
  const analytics = Object.create(Analytics.prototype) as Analytics;
  Object.assign(analytics as any, {
    logger: { info: jest.fn(), log: jest.fn(), error: jest.fn() },
    _analyticsOptions: { analyticsSecretKey: 'secret', appVersion: '1.0.0' },
    _analyticsBrowser: analyticsBrowser,
    _hashedAccountId: null,
    _accountId: null,
  });
  return { analytics, analyticsBrowser };
}

describe('Analytics raw account id', () => {
  it('sets the raw account id on the profile next to the hashed one', async () => {
    const { analytics, analyticsBrowser } = createAnalytics();

    await analytics.identify({ userId: '100', accountId: '372332026' });

    const [hashedUserId, profile] = analyticsBrowser.identify.mock.calls[0];
    expect(hashedUserId).toMatch(/^[0-9a-f]{64}$/);
    expect(profile).toEqual({
      rcAccountId: expect.stringMatching(/^[0-9a-f]{64}$/),
      accountId: '372332026',
    });
    expect(profile.rcAccountId).not.toBe('372332026');
  });

  it('links both the hashed and raw account groups', async () => {
    const { analytics, analyticsBrowser } = createAnalytics();

    await analytics.identify({ userId: '100', accountId: '372332026' });

    expect(analyticsBrowser.group).toHaveBeenCalledTimes(2);
    expect(analyticsBrowser.group).toHaveBeenCalledWith(
      'rcAccountId',
      expect.stringMatching(/^[0-9a-f]{64}$/),
    );
    expect(analyticsBrowser.group).toHaveBeenCalledWith(
      'accountId',
      '372332026',
    );
  });

  it('stringifies a numeric account id', async () => {
    const { analytics, analyticsBrowser } = createAnalytics();

    await analytics.identify({ userId: '100', accountId: 372332026 as any });

    expect(analyticsBrowser.group).toHaveBeenCalledWith(
      'accountId',
      '372332026',
    );
    expect(analytics.trackProps.accountId).toBe('372332026');
  });

  it('sends the raw and hashed account ids with every event', async () => {
    const { analytics } = createAnalytics();

    await analytics.identify({ userId: '100', accountId: '372332026' });

    expect(analytics.trackProps).toEqual(
      expect.objectContaining({
        accountId: '372332026',
        rcAccountId: expect.stringMatching(/^[0-9a-f]{64}$/),
      }),
    );
  });

  it('leaves the account untouched until the account id is known', async () => {
    const { analytics, analyticsBrowser } = createAnalytics();

    await analytics.identify({ userId: '100' });

    expect(analyticsBrowser.identify).toHaveBeenCalledWith(
      expect.any(String),
      { rcAccountId: null },
    );
    expect(analyticsBrowser.group).not.toHaveBeenCalled();
    expect(analytics.trackProps.accountId).toBeNull();
  });

  it('clears the raw account id on reset', async () => {
    const { analytics, analyticsBrowser } = createAnalytics();

    await analytics.identify({ userId: '100', accountId: '372332026' });
    analytics.reset();

    expect(analyticsBrowser.reset).toHaveBeenCalled();
    expect(analytics.trackProps.accountId).toBeNull();
    expect(analytics.trackProps.rcAccountId).toBeNull();
  });
});
