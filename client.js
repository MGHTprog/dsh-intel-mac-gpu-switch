window.__ModuleLoader__.load({
  id: 'dsh-intel-mac-gpu-switch',
  factory(require) {
    const { createElement: h, Fragment, useEffect, useRef, useState } = require('react');
    const namespace = 'intelMacGpuSwitch';
    const route = '/api/dsh-intel-mac-gpu-switch.mode';
    const modes = ['automatic', 'integrated', 'discrete'];
    const copy = {
      en: {
        toggle: 'GPU', title: 'GPU launch preference', automatic: 'Automatic', integrated: 'Integrated (Intel)', discrete: 'Discrete (AMD)',
        preference: 'Next launcher run', save: 'Save preference', saving: 'Saving…', saved: 'Preference saved.',
        loading: 'Reading saved preference…', retry: 'Retry', close: 'Close GPU preferences',
        choose: 'Choose a mode', invalidModeFile: 'The saved preference is invalid. Choose a mode and save it again.',
        readFailed: 'Could not read the saved preference.', writeFailed: 'Could not confirm the save. Check the preference before relaunching.',
        getLauncher: 'Keep the launcher shipped with this plugin version before quitting.',
        manual: 'To apply, fully quit DeepSeek Harness (⌘Q), then open DSH GPU Launcher.command. A normal launch ignores this preference; saving does not change the running app.',
        customDmg: 'If you use the earlier custom DMG, set its separate GPU picker to Automatic before using the launcher.',
        probe: 'Check WebGL renderer', probeLabel: 'Test context renderer', probeNote: 'This measures a new WebGL context only, not the wall scene, video decoder, or CSS blur.',
        probeUnavailable: 'Could not create a WebGL context.', probeHidden: 'This WebGL context does not expose an adapter name.',
      },
      zh: {
        toggle: 'GPU', title: 'GPU 启动偏好', automatic: '自动', integrated: '集成显卡（Intel）', discrete: '独立显卡（AMD）',
        preference: '下次通过启动器启动', save: '保存偏好', saving: '正在保存…', saved: '偏好已保存。',
        loading: '正在读取偏好…', retry: '重试', close: '关闭 GPU 偏好',
        choose: '请选择模式', invalidModeFile: '已保存的偏好无效。请选择模式并重新保存。',
        readFailed: '无法读取已保存的偏好。', writeFailed: '无法确认是否保存成功。请在重新启动之前检查偏好。',
        getLauncher: '退出前请先保存此版本插件附带的启动器。',
        manual: '要应用偏好，请彻底退出 DeepSeek Harness（⌘Q），再打开 DSH GPU Launcher.command。直接打开应用不会读取该偏好；保存不会改变正在运行的应用。',
        customDmg: '若使用早前的自定义 DMG，请先将它自带的 GPU 选项设为“自动”，再使用启动器。',
        probe: '检查 WebGL 渲染器', probeLabel: '测试上下文的渲染器', probeNote: '只检查新建的 WebGL 上下文，不代表壁纸场景、视频解码或 CSS 模糊使用的 GPU。',
        probeUnavailable: '无法创建 WebGL 上下文。', probeHidden: '此 WebGL 上下文未公开适配器名称。',
      },
    };
    const styles = `
      .intelMacGpuSwitch { position: fixed; top: calc(var(--dsh-frame-top-clearance, 48px) + 4px); left: 12px; pointer-events: auto; -webkit-app-region: no-drag; color: var(--dsw-alias-label-primary); }
      .intelMacGpuSwitch button, .intelMacGpuSwitch select { font: inherit; color: inherit; background: var(--dsw-alias-bg-base); border: 1px solid var(--dsw-alias-border-l3); border-radius: 6px; min-height: 26px; }
      .intelMacGpuSwitch button { cursor: pointer; padding: 2px 9px; }
      .intelMacGpuSwitch button:disabled { cursor: default; opacity: .55; }
      .intelMacGpuSwitch button:focus-visible, .intelMacGpuSwitch select:focus-visible { outline: 2px solid var(--dsw-alias-label-primary); outline-offset: 2px; }
      .intelMacGpuSwitch__panel { position: absolute; top: calc(100% + 6px); left: 0; width: min(22rem, calc(100vw - 24px)); box-sizing: border-box; max-height: calc(100dvh - 88px); overflow: auto; padding: 12px; font-size: 13px; line-height: 1.4; border: 1px solid var(--dsw-alias-border-l3); border-radius: 10px; background: var(--dsw-alias-bg-overlay); }
      /* rc.4 renders the separate Harness wordmark inside the macOS sidebar's drag row. */
      @supports (right: anchor(right)) {
        [data-window-drag]:has(svg[viewBox='26 0 156 24']) { anchor-name: --intel-gpu-brand-row; }
        :root:has([data-window-drag] svg[viewBox='26 0 156 24']) .intelMacGpuSwitch {
          left: auto;
          right: anchor(--intel-gpu-brand-row right);
          top: calc(anchor(--intel-gpu-brand-row center) - 13px);
        }
        :root:has([data-window-drag] svg[viewBox='26 0 156 24']) .intelMacGpuSwitch__panel {
          position: fixed;
          top: calc(anchor(--intel-gpu-brand-row center) + 19px);
          left: 12px;
        }
      }
      [data-sidebar-collapsed] .intelMacGpuSwitch { display: none; }
      .intelMacGpuSwitch__row { display: flex; gap: 8px; align-items: center; justify-content: space-between; }
      .intelMacGpuSwitch__panel h2 { font: inherit; font-weight: 600; margin: 0; }
      .intelMacGpuSwitch__panel p { margin: 8px 0; }
      .intelMacGpuSwitch__panel p:last-child { margin-bottom: 0; }
      .intelMacGpuSwitch__panel output { display: block; margin-top: 6px; overflow-wrap: anywhere; }
    `;

    async function loadMode(signal, mode) {
      const response = await fetch(route, mode === undefined
        ? { signal }
        : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode }), signal });
      if (mode === undefined && (response.status === 404 || response.status === 409)) {
        const data = await response.json().catch(() => null);
        if (data?.error === 'unsupported-platform') return { unsupported: true };
        if (data?.error === 'invalid-mode-file') return { invalid: true };
      }
      if (!response.ok) throw new Error('GPU preference request failed');
      const data = await response.json();
      if (!modes.includes(data?.mode)) throw new Error('GPU preference response was invalid');
      return { mode: data.mode };
    }

    function probeRenderer() {
      try {
        const canvas = document.createElement('canvas');
        const options = { failIfMajorPerformanceCaveat: true };
        const gl = canvas.getContext('webgl2', options) || canvas.getContext('webgl', options);
        if (!gl) return { label: 'probeUnavailable' };
        try {
          const debug = gl.getExtension('WEBGL_debug_renderer_info');
          if (!debug) return { label: 'probeHidden' };
          const renderer = gl.getParameter(debug.UNMASKED_RENDERER_WEBGL);
          return typeof renderer === 'string' && renderer.trim()
            ? { renderer }
            : { label: 'probeHidden' };
        } finally {
          gl.getExtension('WEBGL_lose_context')?.loseContext();
        }
      } catch {
        return { label: 'probeUnavailable' };
      }
    }

    function GpuControl({ t }) {
      const [open, setOpen] = useState(false);
      const [chosen, setChosen] = useState('');
      const [canChoose, setCanChoose] = useState(false);
      const [saved, setSaved] = useState(null);
      const [notice, setNotice] = useState(null);
      const [available, setAvailable] = useState(false);
      const [busy, setBusy] = useState(false);
      const [probe, setProbe] = useState(null);
      const active = useRef(null);
      const toggle = useRef(null);
      const id = 'intel-mac-gpu-launch-preferences';
      useEffect(() => {
        const controller = new AbortController();
        void loadMode(controller.signal).then(
          (result) => { if (!controller.signal.aborted && !result.unsupported) setAvailable(true); },
          () => { if (!controller.signal.aborted) setAvailable(true); },
        );
        return () => {
          controller.abort();
          active.current?.abort();
          active.current = null;
        };
      }, []);

      async function refresh(mode) {
        if (active.current) return;
        const controller = new AbortController();
        active.current = controller;
        setBusy(true);
        setNotice(mode === undefined ? 'loading' : 'saving');
        try {
          const confirmed = await loadMode(controller.signal, mode);
          if (controller.signal.aborted) return;
          if (confirmed.unsupported) {
            setAvailable(false);
            return;
          }
          setCanChoose(true);
          if (confirmed.invalid) {
            setSaved(null);
            setChosen('');
            setNotice('invalidModeFile');
            return;
          }
          setChosen(confirmed.mode);
          setSaved(confirmed.mode);
          setNotice(mode === undefined ? null : 'saved');
        } catch {
          if (!controller.signal.aborted) setNotice(mode === undefined ? 'readFailed' : 'writeFailed');
        } finally {
          if (active.current === controller) active.current = null;
          if (!controller.signal.aborted) setBusy(false);
        }
      }

      function close() {
        setOpen(false);
        toggle.current?.focus();
      }
      if (!available) return null;
      return h('div', { className: 'intelMacGpuSwitch', 'data-intel-mac-gpu-switch': '', 'data-window-drag-controls': '', onKeyDown(event) {
        if (event.key === 'Escape' && open) { event.stopPropagation(); close(); }
      } },
      h('style', null, styles),
      h('button', { ref: toggle, type: 'button', title: t('title'), 'aria-label': t('title'), 'aria-expanded': open, 'aria-controls': open ? id : undefined,
        onClick() {
          if (open) close();
          else { setOpen(true); void refresh(); }
        },
      }, t('toggle')),
      open && h('section', { id, className: 'intelMacGpuSwitch__panel', 'data-window-drag-exclude': '', 'aria-labelledby': `${id}-title` },
        h('div', { className: 'intelMacGpuSwitch__row' },
          h('h2', { id: `${id}-title` }, t('title')),
          h('button', { type: 'button', onClick: close, 'aria-label': t('close') }, '×')),
        canChoose && h(Fragment, null,
          h('p', null, h('label', { className: 'intelMacGpuSwitch__row' }, t('preference'),
            h('select', { value: chosen, disabled: busy, onChange: (event) => { setChosen(event.target.value); setNotice(null); } },
              h('option', { value: '', disabled: true }, t('choose')),
              modes.map((mode) => h('option', { value: mode, key: mode }, t(mode)))))),
          h('button', { type: 'button', onClick: () => void refresh(chosen), disabled: busy || !chosen || chosen === saved }, t('save'))),
        notice && h('p', { role: notice.endsWith('Failed') || notice === 'invalidModeFile' ? 'alert' : 'status' }, t(notice)),
        (notice === 'readFailed' || notice === 'writeFailed') && h('button', { type: 'button', onClick: () => void refresh(), disabled: busy }, t('retry')),
        h('p', null, t('getLauncher')),
        h('p', null, t('manual')),
        document.querySelector('[data-desktop-gpu-menu]') && h('p', null, t('customDmg')),
        h('button', { type: 'button', onClick: () => setProbe(probeRenderer()) }, t('probe')),
        probe && h('output', null, probe.renderer ? `${t('probeLabel')}: ${probe.renderer}` : t(probe.label)),
        h('p', null, t('probeNote'))));
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        if (!window.dshDesktop || document.documentElement.dataset.platform !== 'darwin') return;
        ctx.effect(() => ctx.locale.register(namespace, copy));
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: namespace, locale: namespace }, GpuControl));
      },
    };
  },
});
