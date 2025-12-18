export function toggleInputMethod(is: boolean): 'call.unmute' | 'call.mute' {
  return is ? 'call.unmute' : 'call.mute';
}

export function toggleInputParams(kind: string): { channels: string[] } {
  return { channels: [kind] };
}

export function toggleDeafMethod(is: boolean): 'call.undeaf' | 'call.deaf' {
  return is ? 'call.undeaf' : 'call.deaf';
}

export function toggleHandraiseMethod(is: boolean): 'call.lowerhand' | 'call.raisehand' {
  return is ? 'call.lowerhand' : 'call.raisehand';
}
