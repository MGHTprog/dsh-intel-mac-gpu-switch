# DSH-Intel Mac GPU Switch

Choose the GPU preference for the next launcher run of **DeepSeek Harness** without modifying the app bundle or changing macOS graphics settings. For native macOS on switchable dual-GPU Intel Macs (integrated Intel + discrete AMD), with DeepSeek Harness `0.2.1-rc.4`, `^0.2.3-alpha.3`, or `^0.3.0-rc.3` (see `engines.dsh`). Not for Apple silicon, Rosetta, single-GPU systems, or eGPUs.

1. Keep the **DSH GPU Launcher.command** shipped with this plugin version accessible before quitting the app. It opens the stock app found in `/Applications` (`DeepSeek Harness.app` first, then `DeepSeekHarness.app`, then `DeepSeekHarnessIntel.app`), reads the bundle identifier from that app, and refuses to proceed if the app is already running. Do not reuse an older launcher.
2. In the DeepSeek Harness plugin manager, install `dsh-intel-mac-gpu-switch-0.1.5.tgz` by absolute path and enable the bundle. Open **GPU** to the right of the DeepSeek Harness wordmark in the sidebar, choose **Automatic**, **Integrated (Intel)**, or **Discrete (AMD)**, then save.
3. Fully quit DeepSeek Harness with **⌘Q**, then run the launcher. Save does not restart the app or change its current GPU. A normal open does not read this plugin’s preference. Automatic adds no GPU flag; the other options request a GPU via Chromium launch flags, not a guarantee for every task.
4. To check the renderer of a new WebGL test context in the running app, choose **Check WebGL renderer**. This is not a report of the wall scene, video decoder, or CSS blur. Some contexts do not expose a renderer name.

The plugin and launcher use the same one-line file: `${DSH_HOME:-$HOME/.dsh}/plugin-data/dsh-intel-mac-gpu-switch/mode`. Choose **Automatic** to clear the forced launch preference. Prefer the default DSH home; if using an override, the app host and launcher must have the same `DSH_HOME` environment value. The plugin checks for native Intel macOS and the presence of the `gpuswitch` setting using read-only commands. It never sets `pmset` values, stops the app, or launches it. If you build the Dock shortcut from `DeepSeek-Harness-Dock-Shortcut.zip`, keep the shortcut outside `/Applications`: it displays as `DeepSeek Harness.app` and must not replace the stock app.

---

## 中文

仅适用于原生运行 DeepSeek Harness `0.2.1-rc.4`、`^0.2.3-alpha.3` 或 `^0.3.0-rc.3`（见 `engines.dsh`）的双显卡 Intel Mac（Intel 集显 + AMD 独显）。不修改应用包或 macOS 图形设置；不支持 Apple 芯片、Rosetta、单显卡或外接显卡。

1. 退出前先保存当前插件版本附带的 **DSH GPU Launcher.command**，不要混用旧版启动器。它在 `/Applications` 中查找原版应用（依次 `DeepSeek Harness.app`、`DeepSeekHarness.app`、`DeepSeekHarnessIntel.app`），从应用自身读取 Bundle ID；若应用已运行则不会启动第二个实例。
2. 在 DeepSeek Harness 插件管理器使用 `dsh-intel-mac-gpu-switch-0.1.5.tgz` 的本地绝对路径安装并启用本插件，打开侧栏 Harness 标志右侧的 **GPU**，选择 **自动**、**集成显卡（Intel）** 或 **独立显卡（AMD）** 后保存。
3. 按 **⌘Q** 完全退出，再运行启动器。保存不会更改正在运行的应用；按平常方式打开应用不会读取此偏好。自动模式不追加 GPU 参数，其他模式通过 Chromium 启动参数请求对应显卡，不保证每项任务都使用它。
4. **检查 WebGL 渲染器** 只检查新建的 WebGL 测试上下文，不代表壁纸场景、视频解码或 CSS 模糊实际使用的 GPU。部分上下文不会公开渲染器名称。

偏好保存在 `${DSH_HOME:-$HOME/.dsh}/plugin-data/dsh-intel-mac-gpu-switch/mode`。选择 **自动** 即可取消强制偏好。如果自定义 `DSH_HOME`，请确保应用 Host 和启动器取得相同的环境变量值。若按 `DeepSeek-Harness-Dock-Shortcut.zip` 制作 Dock 快捷方式，请不要放进 `/Applications`：它的显示名是 `DeepSeek Harness.app`，不能覆盖原版应用。

## Development

Run `npm test` for isolated logic checks, or `npm pack --dry-run --ignore-scripts` to inspect the package contents. Neither command installs the bundle or runs the launcher.

[MIT + NO CLAUDE (MITNC-1.0)](LICENSE) © 2026 MGHTprog. Previously released versions retain their existing grants; DeepSeek Harness and other third-party components are not covered by this license.
