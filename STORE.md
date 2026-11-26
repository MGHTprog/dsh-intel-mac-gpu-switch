# DSH-Intel Mac GPU Switch — 商店收录说明

**一句话简介：** 为支持双显卡切换的 Intel Mac 选择 DeepSeek Harness 下次启动时的图形处理器：自动、Intel 集成显卡或 AMD 独立显卡。

**源码与许可：** [MGHTprog/dsh-intel-mac-gpu-switch](https://github.com/MGHTprog/dsh-intel-mac-gpu-switch)，MIT。第三方插件，与 DeepSeek、Apple、Intel 和 AMD 无隶属关系。

**运行条件：** macOS Intel Desktop，系统报告支持 Intel/AMD 双显卡切换；DSH 版本见 `package.json` 中的 `engines.dsh`。不适用于 Web 浏览器、Apple silicon 或单显卡 Mac。无需替换 DeepSeek Harness，也不提供定制 DMG。

**安装与操作：** 在 DSH 插件管理器安装发布页的 `.tgz`，另存并解压发布页的 `DSH-GPU-Launcher-macOS.zip`。打开左上角的 GPU 面板，保存选项，按 `⌘Q` 完全退出 DSH，再打开 `DSH GPU Launcher.command`。直接打开 DSH 不会读取插件偏好；普通插件在 Electron 启动后才加载，不能热切换。启动器不结束进程，且不需要管理员权限。此前定制 DMG 的内置 GPU 选项应设为“自动”，避免添加相冲突的参数。

**权限与数据：** 插件在 DSH 本机数据目录保存一个枚举值，不收集资讯，不请求外部服务。启动器读取本机硬件与应用运行状态，向原版 App 传递固定 Chromium 参数，不修改 App 签名、系统电源策略、壁纸文件或其他插件。关闭或卸载插件后，直接启动 DSH 即回到原版启动行为。

**验证口径：** Intel/AMD 启动参数已在双显卡 Intel Mac 上分别验证页面 WebGL 适配器及 GPU 合成状态。CSS 毛玻璃属于 Chromium 合成；面板里的 WebGL 测试不是毛玻璃逐层跟踪，也不报告底下 MP4 的解码器或 macOS WindowServer。收录文案不要承诺某个壁纸或所有系统组件固定在同一张显卡上。

**建议审核：** 检查源码与 MIT 许可证；在受支持机器上安装发布包，选择两种模式各重启一次；确认面板显示的是新 WebGL 上下文的渲染器；确认应用运行时再次运行启动器不会启动第二实例；确认卸载或退出后从原版应用入口启动不受影响。
