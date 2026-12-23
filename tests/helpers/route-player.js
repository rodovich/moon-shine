// The buttons of tools/chrome-player.mjs, pressed by the Node driver. The seed makers play the
// Chrome routes with it, so a seed is always the save that a route would have left.
export function createRoutePlayer(d) {
  const view = () => ({
    mode: d.state.mode, inv: d.state.inventory, flags: d.state.flags, phase: d.state.cityPhase, room: d.state.currentRoom,
    camera: d.state.camera, overlay: d.state.screen.overlay, fade: d.state.screen.fade,
    notes: d.state.notebook.map(({ id }) => id), choice: d.state.script?.choice?.options.map(({ text }) => text),
    say: d.state.script?.wait?.type === 'say' && d.state.script.wait.left === null,
  });
  const read = (ms, stop = () => false) => {
    while (d.state.mode === 'script' && !d.state.script.choice && !stop(view())) {
      if (view().say) d.confirm();
      else d.tick();
    }
    return view();
  };
  return {
    read, state: view, shot() {}, sleep: (ms) => d.idle(Math.round(ms * 0.06)),
    interact: (id) => d.interact(id),
    look: (id) => { d.interact(id); return read(); },
    use: (item, id) => { d.use(item, id); return read(); },
    door: (id, to) => {
      d.interact(id);
      d.idle();
      if (d.state.currentRoom !== to) throw new Error(`${id} led to ${d.state.currentRoom}, not ${to}`);
    },
    choose: (text) => d.choose(text),
    until: (done, what) => { d.until(() => done(view()), undefined, what); return view(); },
    check: (ok, what) => { if (!ok) throw new Error(`failed: ${what}`); },
  };
}
