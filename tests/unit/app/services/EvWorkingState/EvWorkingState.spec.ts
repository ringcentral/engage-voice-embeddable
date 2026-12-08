// Break timer: `EvWorkingState.maxBreakTime` follows the server's max break /
// max lunch time for the current agent state, like Agent One.

jest.mock('@ringcentral-integration/next-core', () => ({
  injectable: () => (target: any) => target,
  optional: () => () => undefined,
  delegate: () => () => undefined,
  action: (
    _target: any,
    _key: string,
    descriptor: PropertyDescriptor,
  ) => descriptor,
  state: () => undefined,
  storage: () => undefined,
  // The real decorator, so the getter memoizes as it does in the app.
  computed: jest.requireActual('reactant-module').computed,
  RcModule: class {},
  PortManager: class {},
  StoragePlugin: class {},
}));
jest.mock('@ringcentral-integration/micro-core/src/app/services', () => ({
  Toast: class {},
}));
jest.mock('src/app/services/EvClient', () => ({ EvClient: class {} }));
jest.mock('src/app/services/EvAuth', () => ({ EvAuth: class {} }));
jest.mock('src/app/services/EvSubscription', () => ({
  EvSubscription: class {},
}));
jest.mock('src/app/services/EvCallMonitor', () => ({
  EvCallMonitor: class {},
}));
jest.mock('src/app/services/EvPresence', () => ({ EvPresence: class {} }));
jest.mock('src/app/services/EvAgentSession', () => ({
  EvAgentSession: class {},
}));
jest.mock('src/app/services/EvCallDisposition', () => ({
  EvCallDisposition: class {},
}));

import { storeKey } from 'reactant-module';

import { EvWorkingState } from 'src/app/services/EvWorkingState/EvWorkingState';

const MINUTE = 60 * 1000;

type AgentSettings = { maxBreakTime?: string; maxLunchTime?: string };

/**
 * Build a working state with a fake store, so `@computed` re-reads its deps
 * only when the store state changes, as it does in the app.
 */
function createWorkingState(settings: AgentSettings = {}) {
  let storeState = {};
  const workingState = Object.create(EvWorkingState.prototype);
  Object.assign(workingState, {
    evAuth: {
      agentSettings: { maxBreakTime: '15', maxLunchTime: '45', ...settings },
    },
    agentState: { agentState: 'AVAILABLE', agentAuxState: 'Available' },
    isPendingDisposition: false,
    [storeKey]: { getState: () => storeState },
  });
  const setAgentState = (agentState: string, agentAuxState = '') => {
    workingState.agentState = { agentState, agentAuxState };
    storeState = {};
  };
  return { workingState: workingState as EvWorkingState, setAgentState };
}

describe('EvWorkingState.maxBreakTime', () => {
  it('follows the agent state after it was read in another state', () => {
    const { workingState, setAgentState } = createWorkingState();
    expect(workingState.maxBreakTime).toBe(0);

    setAgentState('LUNCH', 'Lunch');
    expect(workingState.maxBreakTime).toBe(45 * MINUTE);

    setAgentState('ON-BREAK', 'Coffee');
    expect(workingState.maxBreakTime).toBe(15 * MINUTE);

    setAgentState('AWAY', 'Away');
    expect(workingState.maxBreakTime).toBe(15 * MINUTE);

    setAgentState('AVAILABLE', 'Available');
    expect(workingState.maxBreakTime).toBe(0);
  });

  it.each([['-1'], ['0'], [''], [undefined]])(
    'has no limit when the max lunch time is %p',
    (maxLunchTime) => {
      const { workingState, setAgentState } = createWorkingState({
        maxLunchTime,
      });
      setAgentState('LUNCH', 'Lunch');
      expect(workingState.maxBreakTime).toBe(0);
    },
  );

  it('has no limit without agent settings', () => {
    const { workingState, setAgentState } = createWorkingState();
    Object.assign(workingState, { evAuth: {} });
    setAgentState('ON-BREAK', 'Coffee');
    expect(workingState.maxBreakTime).toBe(0);
  });
});
