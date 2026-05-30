<template>
  <!-- ⭐修复拖拽：必须同时拦截 dragenter, dragover, drop -->
  <div class="devdash-app" @dragenter.prevent @dragover.prevent @drop.prevent="handleFileDrop">
    <!-- 自定义标题栏 -->
    <div class="custom-titlebar">
      <div class="titlebar-drag-region">
        <span class="titlebar-title">DevDash 控制中心</span>
      </div>
      <div class="titlebar-controls">
        <button class="titlebar-btn minimize" title="最小化" @click="handleMinimize">
          <svg width="12" height="12" viewBox="0 0 12 12">
            <rect x="2" y="5.5" width="8" height="1" fill="currentColor" />
          </svg>
        </button>
        <button
          class="titlebar-btn maximize"
          :title="isMaximized ? '还原' : '最大化'"
          @click="handleMaximize"
        >
          <svg v-if="!isMaximized" width="12" height="12" viewBox="0 0 12 12">
            <rect
              x="2"
              y="2"
              width="8"
              height="8"
              stroke="currentColor"
              stroke-width="1"
              fill="none"
            />
          </svg>
          <svg v-else width="12" height="12" viewBox="0 0 12 12">
            <rect
              x="3.5"
              y="1"
              width="6.5"
              height="6.5"
              stroke="currentColor"
              stroke-width="1"
              fill="none"
            />
            <rect
              x="1"
              y="3.5"
              width="6.5"
              height="6.5"
              stroke="currentColor"
              stroke-width="1"
              fill="var(--titlebar-bg)"
            />
          </svg>
        </button>
        <button class="titlebar-btn close" title="关闭" @click="handleClose">
          <svg width="12" height="12" viewBox="0 0 12 12">
            <path
              d="M2 2L10 10M10 2L2 10"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            />
          </svg>
        </button>
      </div>
    </div>

    <div v-if="!currentPlugin" class="home-view">
      <div class="search-header">
        <div class="search-box">
          <span class="search-icon">🔍</span>
          <input
            v-model="searchQuery"
            type="text"
            placeholder="搜索工具或拖入本地应用(.exe/.lnk)添加"
            autofocus
          />
        </div>
      </div>

      <div class="plugin-container">
        <!-- 拖拽排序网格 -->
        <draggable
          v-if="!searchQuery && plugins.length > 0"
          v-model="plugins"
          item-key="id"
          class="plugin-grid"
          ghost-class="ghost"
          animation="200"
          @end="savePluginOrder"
        >
          <template #item="{ element: plugin }">
            <div
              class="plugin-card"
              :title="plugin.description || 'DevDash 插件'"
              @click="handlePluginClick(plugin)"
              @contextmenu.prevent="showContextMenu($event, plugin)"
            >
              <div class="icon-wrapper">
                <img
                  :src="plugin.iconPath"
                  :alt="plugin.name"
                  class="plugin-icon"
                  @error="handleImageError"
                />
              </div>
              <p class="plugin-name">{{ plugin.name }}</p>
            </div>
          </template>
        </draggable>

        <div v-else-if="searchQuery && filteredPlugins.length > 0" class="plugin-grid">
          <div
            v-for="plugin in filteredPlugins"
            :key="plugin.id"
            class="plugin-card"
            @click="handlePluginClick(plugin)"
            @contextmenu.prevent="showContextMenu($event, plugin)"
          >
            <div class="icon-wrapper">
              <img :src="plugin.iconPath" class="plugin-icon" @error="handleImageError" />
            </div>
            <p class="plugin-name">{{ plugin.name }}</p>
          </div>
        </div>

        <div v-else class="empty-state">
          <span class="empty-emoji">🪹</span>
          <p v-if="searchQuery">没有找到相关插件</p>
          <p v-else>暂无插件，请拖拽 .exe 或 .lnk 文件到此处</p>
        </div>
      </div>

      <div class="settings-btn" title="系统设置" @click="showSettings = true">⚙️</div>
    </div>

    <!-- 沙箱模式 -->
    <div v-else class="sandbox-view">
      <div class="sandbox-header">
        <button class="btn-back" @click="goHome"><span class="back-arrow">←</span> 返回</button>
        <span class="sandbox-title">{{ currentPlugin.name }}</span>
      </div>
      <div class="sandbox-content">
        <iframe :src="currentPlugin.indexPath" frameborder="0"></iframe>
      </div>
    </div>

    <!-- 设置面板 -->
    <div v-if="showSettings" class="settings-overlay">
      <div class="settings-modal">
        <h3>系统设置</h3>

        <div class="setting-item">
          <label>全局唤醒热键：</label>
          <input
            type="text"
            :value="sysConfig.hotkey"
            placeholder="直接按下组合键..."
            readonly
            class="hotkey-input"
            @keydown="recordHotkey"
          />
        </div>

        <div class="setting-item toggle-item">
          <label>开机自启动：</label>
          <label class="switch"
            ><input v-model="sysConfig.autoStart" type="checkbox" /><span
              class="slider round"
            ></span
          ></label>
        </div>

        <div class="setting-item">
          <label>自定义背景图片：</label>
          <div class="bg-selector">
            <!-- ⭐修复：直接调用 JS 函数，抛弃 input 标签 -->
            <button class="btn-select-file" @click="handleImageSelect">📁 选择本地图片</button>
            <button
              v-if="sysConfig.backgroundImage"
              class="btn-clear-file"
              @click="clearBackground"
            >
              恢复默认
            </button>
          </div>
        </div>

        <div class="setting-item">
          <label>主题插件：</label>
          <div class="theme-selector">
            <div class="theme-toggle-row">
              <span class="theme-label">启用主题</span>
              <label class="switch">
                <input v-model="themeEnabled" type="checkbox" @change="handleThemeToggle" />
                <span class="slider round"></span>
              </label>
            </div>
            <div v-if="themeEnabled && availableThemes.length > 0" class="theme-list">
              <div
                v-for="theme in availableThemes"
                :key="theme.id"
                class="theme-card"
                :class="{ active: currentTheme && currentTheme.id === theme.id }"
                @click="selectTheme(theme)"
              >
                <div class="theme-preview" :style="getThemePreviewStyle(theme)"></div>
                <div class="theme-info">
                  <span class="theme-name">{{ theme.name }}</span>
                  <span class="theme-desc">{{ theme.description || '暂无描述' }}</span>
                </div>
                <div v-if="currentTheme && currentTheme.id === theme.id" class="theme-active-badge">
                  ✓
                </div>
              </div>
            </div>
            <div v-else-if="themeEnabled && availableThemes.length === 0" class="theme-empty">
              暂无可用主题
            </div>
            <div v-if="currentTheme" class="theme-current">
              <span>当前主题: </span>
              <span class="current-theme-name">{{ currentTheme.name }}</span>
              <button class="btn-reset-theme" @click="resetTheme">重置默认</button>
            </div>
          </div>
        </div>

        <div class="settings-actions">
          <button class="btn-cancel" @click="showSettings = false">关闭</button>
          <button class="btn-save" @click="saveSettings">保存并生效</button>
        </div>
      </div>
    </div>
    <!-- ⭐新增：一个铺满全屏的透明遮罩层，只要点到它，就触发 closeContextMenu 关闭菜单 -->
    <div
      v-if="contextMenu.visible"
      class="context-menu-overlay"
      @click="closeContextMenu"
      @contextmenu.prevent="closeContextMenu"
    ></div>

    <div
      v-if="contextMenu.visible"
      class="context-menu"
      :style="{ top: contextMenu.y + 'px', left: contextMenu.x + 'px' }"
    >
      <div class="menu-item delete" @click="deleteSelectedPlugin">🗑️ 删除此应用</div>
      <!-- 预留位置：以后你可以加更多功能 -->
      <!-- <div class="menu-item">📁 打开所在文件夹</div> -->
    </div>

    <!-- 设置保存成功 Toast -->
    <Transition name="toast">
      <div v-if="showSuccessToast" class="toast-success">
        <svg class="toast-icon" width="20" height="20" viewBox="0 0 20 20" fill="none">
          <circle cx="10" cy="10" r="9" stroke="currentColor" stroke-width="2" />
          <path
            d="M6 10L9 13L14 7"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        <span>设置已生效</span>
      </div>
    </Transition>

    <!-- Widget 容器层 -->
    <div v-if="activeWidgets.length > 0" class="widget-layer">
      <div
        v-for="widget in activeWidgets"
        :key="widget.id"
        class="widget-item"
        :style="widget.position || { right: '20px', bottom: '80px' }"
      >
        <div class="widget-header">
          <span class="widget-title">{{ widget.name }}</span>
          <button class="widget-close" @click="handleWidgetClick(widget)">×</button>
        </div>
        <div class="widget-content">
          <iframe :src="widget.widgetPath || widget.indexPath" frameborder="0"></iframe>
        </div>
      </div>
    </div>

    <!-- Service 运行状态指示器 -->
    <div v-if="runningServices.length > 0" class="service-indicator">
      <div
        v-for="service in runningServices"
        :key="service.id"
        class="service-badge"
        :title="`${service.name} 运行中`"
      >
        <span class="service-dot"></span>
        <span class="service-name">{{ service.name }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, toRaw } from 'vue'
import draggable from 'vuedraggable'
import defaultBgUrl from './assets/bg.jpg'

const plugins = ref([])
const currentPlugin = ref(null)
const searchQuery = ref('')
const showSettings = ref(false)
const isMaximized = ref(false)

const handleMinimize = () => windowControls.minimize()
const handleMaximize = () => windowControls.maximize()
const handleClose = () => windowControls.close()

const sysConfig = ref({
  hotkey: 'Alt+Space',
  autoStart: false,
  backgroundImage: '',
  pluginOrder: []
})

const activeWidgets = ref([])
const currentTheme = ref(null)
const runningServices = ref([])
const themeEnabled = ref(false)
const availableThemes = ref([])

const contextMenu = ref({
  visible: false,
  x: 0,
  y: 0,
  plugin: null
})

// ⭐ 背景图片缓存机制
class ImageCache {
  constructor(maxSize = 5, maxMemoryMB = 10) {
    this.maxSize = maxSize
    this.maxMemoryBytes = maxMemoryMB * 1024 * 1024
    this.cache = new Map()
    this.currentMemory = 0
  }

  get(key) {
    if (!this.cache.has(key)) {
      return null
    }
    const value = this.cache.get(key)
    this.cache.delete(key)
    this.cache.set(key, value)
    return value.dataUrl
  }

  set(key, dataUrl, sizeBytes) {
    if (this.cache.has(key)) {
      this.currentMemory -= this.cache.get(key).size
      this.cache.delete(key)
    }

    while (
      this.cache.size >= this.maxSize ||
      this.currentMemory + sizeBytes > this.maxMemoryBytes
    ) {
      const firstKey = this.cache.keys().next().value
      if (firstKey) {
        this.currentMemory -= this.cache.get(firstKey).size
        this.cache.delete(firstKey)
      } else {
        break
      }
    }

    this.cache.set(key, { dataUrl, size: sizeBytes })
    this.currentMemory += sizeBytes
  }

  clear() {
    this.cache.clear()
    this.currentMemory = 0
  }

  size() {
    return this.cache.size
  }

  getMemoryUsage() {
    return {
      count: this.cache.size,
      bytes: this.currentMemory,
      mb: (this.currentMemory / (1024 * 1024)).toFixed(2)
    }
  }
}

const imageCache = new ImageCache()

// 呼出菜单
const showContextMenu = (e, plugin) => {
  contextMenu.value = {
    visible: true,
    x: e.clientX,
    y: e.clientY,
    plugin: plugin
  }
}

// ⭐ 关闭菜单 (供遮罩层点击时调用)
const closeContextMenu = () => {
  contextMenu.value.visible = false
}

// 删除选中应用
const deleteSelectedPlugin = async () => {
  const plugin = contextMenu.value.plugin
  if (!plugin) return

  const isConfirm = confirm(`🚨 警告：\n确定要将 [${plugin.name}] 从控制中心移除吗？`)

  if (isConfirm) {
    const res = await window.devdashAPI.deletePlugin(plugin.pluginDirPath)
    if (res.success) {
      plugins.value = plugins.value.filter((p) => p.id !== plugin.id)
      closeContextMenu()
    } else {
      alert('❌ 删除失败：' + res.error)
    }
  }
}

onMounted(async () => {
  const startTime = performance.now()
  try {
    const [pluginsData, savedConfig, maximized] = await Promise.all([
      window.devdashAPI.getPlugins(),
      window.devdashAPI.getConfig(),
      windowControls.isMaximized()
    ])

    isMaximized.value = maximized

    windowControls.onMaximizedChange((maximized) => {
      isMaximized.value = maximized
    })

    plugins.value = pluginsData

    if (savedConfig) {
      sysConfig.value = { ...sysConfig.value, ...savedConfig }
      applyBackground(sysConfig.value.backgroundImage)

      if (sysConfig.value.pluginOrder && sysConfig.value.pluginOrder.length > 0) {
        const orderMap = new Map()
        sysConfig.value.pluginOrder.forEach((id, index) => orderMap.set(id, index))
        plugins.value.sort((a, b) => {
          const indexA = orderMap.get(a.id) ?? 999
          const indexB = orderMap.get(b.id) ?? 999
          return indexA - indexB
        })
      }
    } else {
      applyBackground('')
    }

    const themes = plugins.value.filter((p) => p.type === 'theme')
    if (themes.length > 0) {
      console.log(`[插件系统] 发现 ${themes.length} 个主题插件`)
    }

    const widgets = plugins.value.filter((p) => p.type === 'widget')
    if (widgets.length > 0) {
      console.log(`[插件系统] 发现 ${widgets.length} 个小组件插件`)
    }

    const services = plugins.value.filter((p) => p.type === 'service')
    if (services.length > 0) {
      console.log(`[插件系统] 发现 ${services.length} 个服务插件`)
    }

    availableThemes.value = plugins.value.filter((p) => p.type === 'theme')
    themeEnabled.value = savedConfig?.theme?.enabled || false
    if (savedConfig?.theme?.currentThemeId) {
      const theme = availableThemes.value.find((t) => t.id === savedConfig.theme.currentThemeId)
      if (theme) {
        currentTheme.value = theme
        applyThemeStyles(theme.styleContent)
      }
    }

    const endTime = performance.now()
    console.log(`[性能监控] 初始化完成: ${(endTime - startTime).toFixed(2)}ms`)
  } catch (error) {
    console.error('❌ 初始化失败:', error)
  }
})

onUnmounted(() => {
  window.removeEventListener('click', closeContextMenu)
})

// 壁纸切换系统
const applyBackground = (imageUrl) => {
  const finalUrl = imageUrl || defaultBgUrl

  const cachedImage = imageCache.get(finalUrl)
  if (cachedImage) {
    document.documentElement.style.setProperty('--app-bg-image', `url("${cachedImage}")`)
    return
  }

  const img = new Image()
  img.onload = () => {
    const maxWidth = 1920
    const maxHeight = 1080
    let width = img.width
    let height = img.height

    if (width > maxWidth || height > maxHeight) {
      const ratio = Math.min(maxWidth / width, maxHeight / height)
      width *= ratio
      height *= ratio
    }

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    ctx.drawImage(img, 0, 0, width, height)
    const quality = width * height > 1920 * 1080 ? 0.5 : 0.7
    const dataUrl = canvas.toDataURL('image/jpeg', quality)

    const sizeBytes = Math.ceil(dataUrl.length / 1.37)
    imageCache.set(finalUrl, dataUrl, sizeBytes)

    const memInfo = imageCache.getMemoryUsage()
    console.log(`[性能监控] 图片缓存: ${memInfo.count}张, 内存占用: ${memInfo.mb}MB`)

    document.documentElement.style.setProperty('--app-bg-image', `url("${dataUrl}")`)
  }
  img.onerror = () => {
    document.documentElement.style.setProperty('--app-bg-image', `url("${defaultBgUrl}")`)
  }
  img.src = finalUrl
}

const handleImageSelect = async () => {
  // ⭐调用主进程，打开原生选择器
  const res = await window.devdashAPI.selectAndSaveBg()

  if (res.success) {
    sysConfig.value.backgroundImage = res.url
    applyBackground(res.url)
    updateConfig() // 使用批量更新配置
  } else if (!res.canceled) {
    alert('❌ 壁纸保存失败: ' + res.error)
  }
}

const clearBackground = () => {
  sysConfig.value.backgroundImage = ''
  applyBackground('')
  updateConfig() // 使用批量更新配置
}

// 拖入快捷方式生成插件
const handleFileDrop = async (e) => {
  if (!e.dataTransfer || !e.dataTransfer.files || e.dataTransfer.files.length === 0) return

  const file = toRaw(e.dataTransfer.files[0])
  const filePath = window.devdashAPI.getFilePath(file) || file.path

  if (!filePath) {
    alert(
      '⚠️ 无法获取文件路径！\n\n原因：你的开发工具(VSCode)可能处于"管理员模式"！\n请重启 VSCode，以普通模式运行，或者打包后运行。'
    )
    return
  }

  const lowerPath = filePath.toLowerCase()
  if (lowerPath.endsWith('.exe') || lowerPath.endsWith('.lnk')) {
    const fileName = file.name.replace(/\.[^/.]+$/, '')
    const res = await window.devdashAPI.addShortcut(filePath, fileName)

    if (res.success) {
      plugins.value = await window.devdashAPI.getPlugins()
      alert(`✅ 已成功添加 [${fileName}] !`)
    } else {
      alert('❌ 添加失败: ' + res.error)
    }
  } else {
    alert('⚠️ 仅支持拖拽 .exe 或 .lnk 格式的文件！')
  }
}

// 配置更新节流
let configUpdateTimer = null

const updateConfig = async () => {
  clearTimeout(configUpdateTimer)
  configUpdateTimer = setTimeout(async () => {
    try {
      await window.devdashAPI.setConfig(JSON.parse(JSON.stringify(sysConfig.value)))
    } catch (error) {
      console.error('❌ 配置更新失败:', error)
    }
  }, 300) // 300ms 节流，避免频繁调用
}

const savePluginOrder = () => {
  sysConfig.value.pluginOrder = plugins.value.map((p) => p.id)
  updateConfig()
}

const filteredPlugins = computed(() => {
  if (!searchQuery.value) return plugins.value
  const query = searchQuery.value.toLowerCase()
  return plugins.value.filter(
    (plugin) =>
      plugin.name.toLowerCase().includes(query) ||
      (plugin.description && plugin.description.toLowerCase().includes(query)) ||
      (plugin.id && plugin.id.toLowerCase().includes(query))
  )
})

const handlePluginClick = (plugin) => {
  if (plugin.type === 'tool') {
    currentPlugin.value = plugin
  } else if (plugin.type === 'external') {
    window.devdashAPI.runExternal(plugin.path_win || plugin.path_mac)
  } else if (plugin.type === 'widget') {
    handleWidgetClick(plugin)
  } else if (plugin.type === 'theme') {
    handleThemeApply(plugin)
  } else if (plugin.type === 'service') {
    handleServiceToggle(plugin)
  }
}

const handleWidgetClick = async (widget) => {
  const existingIndex = activeWidgets.value.findIndex((w) => w.id === widget.id)
  if (existingIndex >= 0) {
    activeWidgets.value.splice(existingIndex, 1)
    await window.devdashAPI.widget.hide(widget.id)
  } else {
    activeWidgets.value.push(widget)
    await window.devdashAPI.widget.show(widget.id)
  }
}

const handleThemeApply = async (theme) => {
  const result = await window.devdashAPI.theme.apply(theme.id)
  if (result.success) {
    currentTheme.value = result.theme
    applyThemeStyles(result.theme.styleContent)
  }
}

const applyThemeStyles = (styleContent) => {
  let styleEl = document.getElementById('custom-theme-styles')
  if (!styleEl) {
    styleEl = document.createElement('style')
    styleEl.id = 'custom-theme-styles'
    document.head.appendChild(styleEl)
  }
  styleEl.textContent = styleContent
}

const resetTheme = async () => {
  await window.devdashAPI.theme.reset()
  currentTheme.value = null
  themeEnabled.value = false
  const styleEl = document.getElementById('custom-theme-styles')
  if (styleEl) {
    styleEl.textContent = ''
  }
  updateThemeConfig()
}

const selectTheme = async (theme) => {
  if (!themeEnabled.value) {
    themeEnabled.value = true
  }
  const result = await window.devdashAPI.theme.apply(theme.id)
  if (result.success) {
    currentTheme.value = result.theme
    applyThemeStyles(result.theme.styleContent)
    updateThemeConfig()
  }
}

const handleThemeToggle = () => {
  if (themeEnabled.value && availableThemes.value.length > 0 && !currentTheme.value) {
    selectTheme(availableThemes.value[0])
  } else if (!themeEnabled.value) {
    resetTheme()
  }
  updateThemeConfig()
}

const updateThemeConfig = () => {
  sysConfig.value.theme = {
    enabled: themeEnabled.value,
    currentThemeId: currentTheme.value?.id || null
  }
}

const getThemePreviewStyle = (theme) => {
  if (theme.styleContent) {
    const match = theme.styleContent.match(/--accent-color:\s*([^;]+);/)
    if (match) {
      return { background: `linear-gradient(135deg, ${match[1]}, ${match[1]}88)` }
    }
  }
  return { background: 'linear-gradient(135deg, #667eea, #764ba2)' }
}

const handleServiceToggle = async (service) => {
  const isRunning = runningServices.value.some((s) => s.id === service.id)
  if (isRunning) {
    await window.devdashAPI.service.stop(service.id)
    runningServices.value = runningServices.value.filter((s) => s.id !== service.id)
  } else {
    await window.devdashAPI.service.start(service.id)
    runningServices.value.push({ ...service, status: 'running' })
  }
}

const goHome = () => {
  currentPlugin.value = null
  searchQuery.value = ''
}

const handleImageError = (e) => {
  e.target.src =
    'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" fill="%23666"><rect width="100" height="100" fill="%23333"/><text x="50" y="55" font-size="30" text-anchor="middle" fill="white">?</text></svg>'
}

const recordHotkey = (e) => {
  e.preventDefault()
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return
  const keys = []
  if (e.ctrlKey || e.metaKey) keys.push('CommandOrControl')
  if (e.altKey) keys.push('Alt')
  if (e.shiftKey) keys.push('Shift')
  let mainKey = e.key.toUpperCase()
  if (mainKey === ' ') mainKey = 'Space'
  keys.push(mainKey)
  if (keys.length > 0) sysConfig.value.hotkey = keys.join('+')
}

const saveSettings = async () => {
  try {
    await window.devdashAPI.setConfig(JSON.parse(JSON.stringify(sysConfig.value)))
    showSuccessToast.value = true
    setTimeout(() => {
      showSuccessToast.value = false
    }, 2000)
    showSettings.value = false
  } catch {
    alert('保存失败，请检查快捷键冲突！')
  }
}

const showSuccessToast = ref(false)
</script>
<style>
/* 这里保留你原本所有的 CSS，只需新增下面这一个 Ghost 类 */
/* 拖拽时的幽灵占位符特效 */
.ghost {
  opacity: 0.3;
  transform: scale(0.95);
  background-color: var(--accent-hover);
  border: 2px dashed var(--accent-color);
}

/* ================== 下面是你原本的完整 CSS ================== */
#app {
  max-width: none !important;
  margin: 0 !important;
  padding: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
  text-align: left !important;
}
:root {
  --app-bg-image: url('./assets/bg.jpg');
  --bg-color: transparent;
  --card-bg: rgba(30, 30, 40, 0.7);
  --card-hover: rgba(50, 50, 60, 0.9);
  --text-primary: #ffffff;
  --text-secondary: #cccccc;
  --accent-color: #ff79c6;
  --accent-hover: #ff92d0;
  --titlebar-bg: rgba(15, 23, 42, 0.95);
  --titlebar-border: rgba(255, 255, 255, 0.1);
  --titlebar-btn-hover: rgba(255, 255, 255, 0.1);
  --titlebar-btn-close-hover: #e81123;
}
body {
  margin: 0;
  padding: 0;
  font-family: -apple-system, sans-serif;
  color: var(--text-primary);
  user-select: none;
  overflow: hidden;
  background-image: var(--app-bg-image);
  background-size: cover;
  background-position: center;
  background-attachment: fixed;
  transition: background-image 0.3s ease;
}
.devdash-app {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  position: relative;
  background-image: var(--app-bg-image);
  background-size: cover;
  background-position: center;
  background-attachment: fixed;
  background-color: rgba(0, 0, 0, 0.4);
  transition: background-image 0.3s ease;
}

.custom-titlebar {
  height: 36px;
  background: var(--titlebar-bg);
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--titlebar-border);
  flex-shrink: 0;
}

.titlebar-drag-region {
  flex: 1;
  height: 100%;
  display: flex;
  align-items: center;
  padding-left: 16px;
  -webkit-app-region: drag;
  app-region: drag;
}

.titlebar-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
  opacity: 0.9;
  pointer-events: none;
}

.titlebar-controls {
  display: flex;
  height: 100%;
  -webkit-app-region: no-drag;
  app-region: no-drag;
}

.titlebar-btn {
  width: 46px;
  height: 100%;
  border: none;
  background: transparent;
  color: var(--text-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.titlebar-btn:hover {
  background-color: var(--titlebar-btn-hover);
}

.titlebar-btn.close:hover {
  background-color: var(--titlebar-btn-close-hover);
}

.titlebar-btn:active {
  background-color: rgba(255, 255, 255, 0.15);
}

.titlebar-btn.close:active {
  background-color: #bf0f1d;
}

.search-header {
  padding: 20px 30px;
  background: rgba(30, 30, 46, 0.6);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}
.search-box {
  display: flex;
  align-items: center;
  background-color: rgba(0, 0, 0, 0.5);
  border-radius: 12px;
  padding: 0 15px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.search-icon {
  font-size: 20px;
  margin-right: 10px;
  opacity: 0.7;
}
.search-box input {
  flex: 1;
  background: transparent;
  border: none;
  color: var(--text-primary);
  font-size: 18px;
  padding: 15px 0;
  outline: none;
}
.home-view {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.plugin-container {
  flex: 1;
  padding: 30px;
  overflow-y: auto;
}
.plugin-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(115px, 1fr));
  gap: 20px;
}
.plugin-card {
  background-color: var(--card-bg);
  border-radius: 16px;
  padding: 20px 10px 15px;
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.05);
  transition: 0.3s;
}
.plugin-card:hover {
  transform: translateY(-5px);
  background-color: var(--card-hover);
}
.icon-wrapper {
  width: 50px;
  height: 50px;
  margin-bottom: 12px;
  display: flex;
  justify-content: center;
  align-items: center;
}
.plugin-icon {
  max-width: 100%;
  max-height: 100%;
  filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.3));
}
.plugin-name {
  margin: 0;
  font-size: 13px;
  color: var(--text-primary);
  text-align: center;
  word-break: break-all;
}
.plugin-author {
  margin: 4px 0 0 0;
  font-size: 11px;
  color: var(--accent-color);
  opacity: 0.8;
}
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  opacity: 0.5;
}
.empty-emoji {
  font-size: 40px;
  margin-bottom: 10px;
}
.sandbox-view {
  width: 100%;
  flex: 1;
  display: flex;
  flex-direction: column;
}
.sandbox-header {
  height: 50px;
  background-color: rgba(30, 30, 40, 0.8);
  display: flex;
  align-items: center;
  padding: 0 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}
.btn-back {
  background: transparent;
  border: none;
  color: var(--accent-color);
  cursor: pointer;
  font-size: 14px;
}
.sandbox-title {
  margin: 0 auto;
  font-weight: 600;
  font-size: 14px;
  transform: translateX(-40px);
}
.sandbox-content {
  width: 100%;
  flex: 1;
  background: rgba(255, 255, 255, 0.95);
}
.sandbox-content iframe {
  width: 100%;
  height: 100%;
  display: block;
  border: none;
}
.settings-btn {
  position: fixed;
  bottom: 20px;
  left: 20px;
  font-size: 24px;
  cursor: pointer;
  opacity: 0.5;
  z-index: 100;
  transition: all 0.3s ease;
}
.settings-btn:hover {
  opacity: 1;
  transform: rotate(90deg) scale(1.1);
}
.settings-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 999;
  backdrop-filter: blur(5px);
}
.settings-modal {
  background: var(--card-bg);
  padding: 30px;
  border-radius: 16px;
  width: 450px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5);
  animation: modalPop 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}
@keyframes modalPop {
  0% {
    transform: scale(0.8) translateY(20px);
    opacity: 0;
  }
  100% {
    transform: scale(1) translateY(0);
    opacity: 1;
  }
}
.settings-modal h3 {
  margin-top: 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  padding-bottom: 15px;
}
.setting-item {
  margin-bottom: 25px;
  display: flex;
  flex-direction: column;
}
.setting-item label {
  margin-bottom: 10px;
  color: var(--text-primary);
  font-size: 14px;
}
.hotkey-input {
  padding: 12px 15px;
  background: rgba(0, 0, 0, 0.5);
  border: 1px solid #555;
  color: var(--accent-color);
  border-radius: 8px;
  font-size: 16px;
  font-weight: bold;
  font-family: monospace;
  text-align: center;
  cursor: pointer;
  transition: all 0.2s;
}
.hotkey-input:focus {
  border-color: var(--accent-color);
  box-shadow: 0 0 0 3px rgba(137, 180, 250, 0.3);
}
.toggle-item {
  flex-direction: row;
  justify-content: space-between;
  align-items: center;
}
.switch {
  position: relative;
  display: inline-block;
  width: 46px;
  height: 24px;
}
.switch input {
  opacity: 0;
  width: 0;
  height: 0;
}
.slider {
  position: absolute;
  cursor: pointer;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(255, 255, 255, 0.2);
  border-radius: 24px;
  transition: 0.4s;
}
.slider:before {
  position: absolute;
  content: '';
  height: 18px;
  width: 18px;
  left: 3px;
  bottom: 3px;
  background-color: white;
  border-radius: 50%;
  transition: 0.4s cubic-bezier(0.4, 0, 0.2, 1);
}
input:checked + .slider {
  background-color: var(--accent-color);
}
input:checked + .slider:before {
  transform: translateX(22px);
}
.bg-selector {
  display: flex;
  gap: 10px;
  margin-top: 5px;
}
.btn-select-file {
  background: rgba(255, 255, 255, 0.1);
  color: white;
  border: 1px solid #555;
  padding: 8px 15px;
  border-radius: 6px;
  cursor: pointer;
  transition: 0.2s;
}
.btn-select-file:hover {
  background: rgba(255, 255, 255, 0.2);
  border-color: var(--accent-color);
}
.btn-clear-file {
  background: transparent;
  color: #ff6b6b;
  border: 1px solid #ff6b6b;
  padding: 8px 15px;
  border-radius: 6px;
  cursor: pointer;
  transition: 0.2s;
}
.btn-clear-file:hover {
  background: rgba(255, 107, 107, 0.1);
}
.settings-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 35px;
}
.btn-save {
  background: var(--accent-color);
  color: #000;
  padding: 10px 20px;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
  transition: all 0.2s;
}
.btn-save:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(137, 180, 250, 0.4);
}
.btn-cancel {
  background: transparent;
  color: white;
  border: 1px solid #555;
  padding: 10px 20px;
  border-radius: 8px;
  cursor: pointer;
  transition: 0.2s;
}
.btn-cancel:hover {
  background: rgba(255, 255, 255, 0.1);
}
/* ========================================== */
/* 自定义右键菜单样式 (高斯模糊 + 悬浮动效) */
/* ========================================== */
.context-menu {
  position: fixed;
  background: rgba(40, 40, 50, 0.85);
  backdrop-filter: blur(15px);
  border: 1px solid rgba(255, 255, 255, 0.15);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
  border-radius: 10px;
  padding: 8px;
  min-width: 160px;
  z-index: 9999;
  animation: menuFadeIn 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
}

@keyframes menuFadeIn {
  from {
    opacity: 0;
    transform: scale(0.95);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.menu-item {
  padding: 10px 15px;
  color: #fff;
  font-size: 13px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  gap: 8px;
}

.menu-item:hover {
  background: rgba(255, 255, 255, 0.1);
}

/* 删除按钮做特殊的悬浮变红处理 */
.menu-item.delete:hover {
  background: rgba(255, 70, 70, 0.8);
  color: white;
}

/* 右键菜单的隐形遮罩层 */
.context-menu-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  z-index: 9998;
  background: transparent;
}

/* 设置保存成功 Toast */
.toast-success {
  position: fixed;
  bottom: 30px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 24px;
  background: rgba(34, 197, 94, 0.95);
  color: #ffffff;
  font-size: 14px;
  font-weight: 500;
  border-radius: 10px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.4);
  z-index: 10000;
  backdrop-filter: blur(10px);
}

.toast-icon {
  flex-shrink: 0;
}

.toast-enter-active {
  animation: toastIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}

.toast-leave-active {
  animation: toastOut 0.2s ease-out forwards;
}

@keyframes toastIn {
  0% {
    opacity: 0;
    transform: translateX(-50%) translateY(20px);
  }
  100% {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }
}

@keyframes toastOut {
  0% {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }
  100% {
    opacity: 0;
    transform: translateX(-50%) translateY(-10px);
  }
}

/* Widget 容器层样式 */
.widget-layer {
  position: fixed;
  top: 36px;
  right: 0;
  bottom: 0;
  width: 320px;
  z-index: 1000;
  pointer-events: none;
}

.widget-item {
  position: absolute;
  width: 300px;
  height: 400px;
  background: rgba(30, 30, 40, 0.95);
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.5);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  pointer-events: auto;
  animation: widgetSlideIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}

@keyframes widgetSlideIn {
  from {
    opacity: 0;
    transform: translateX(50px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

.widget-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 15px;
  background: rgba(0, 0, 0, 0.3);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.widget-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.widget-close {
  width: 24px;
  height: 24px;
  border: none;
  background: rgba(255, 70, 70, 0.2);
  color: #ff6b6b;
  border-radius: 50%;
  cursor: pointer;
  font-size: 16px;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.widget-close:hover {
  background: rgba(255, 70, 70, 0.6);
  color: white;
}

.widget-content {
  flex: 1;
  overflow: hidden;
}

.widget-content iframe {
  width: 100%;
  height: 100%;
  border: none;
}

/* Service 运行状态指示器 */
.service-indicator {
  position: fixed;
  bottom: 20px;
  right: 20px;
  display: flex;
  gap: 8px;
  z-index: 900;
}

.service-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: rgba(30, 30, 40, 0.9);
  backdrop-filter: blur(10px);
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
}

.service-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #4ade80;
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}

.service-name {
  font-size: 12px;
  color: var(--text-primary);
}

/* 主题选择器样式 */
.theme-selector {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.theme-toggle-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.theme-label {
  color: var(--text-secondary);
  font-size: 13px;
}

.theme-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 200px;
  overflow-y: auto;
  padding: 4px;
}

.theme-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.2s;
  position: relative;
}

.theme-card:hover {
  background: rgba(0, 0, 0, 0.5);
  border-color: rgba(255, 255, 255, 0.2);
}

.theme-card.active {
  border-color: var(--accent-color);
  background: rgba(137, 180, 250, 0.1);
}

.theme-preview {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  flex-shrink: 0;
}

.theme-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.theme-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
}

.theme-desc {
  font-size: 11px;
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.theme-active-badge {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--accent-color);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: bold;
}

.theme-empty {
  text-align: center;
  padding: 20px;
  color: var(--text-secondary);
  font-size: 13px;
}

.theme-current {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: rgba(0, 0, 0, 0.2);
  border-radius: 8px;
  font-size: 12px;
  color: var(--text-secondary);
}

.current-theme-name {
  color: var(--accent-color);
  font-weight: 500;
}

.btn-reset-theme {
  margin-left: auto;
  padding: 4px 10px;
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: var(--text-secondary);
  border-radius: 6px;
  font-size: 11px;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-reset-theme:hover {
  background: rgba(255, 255, 255, 0.1);
  color: var(--text-primary);
}
</style>
