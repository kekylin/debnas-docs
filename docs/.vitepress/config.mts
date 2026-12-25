import { defineConfig } from 'vitepress'
export default defineConfig({
  base: '/debnas-docs/',
  lang: 'zh-CN',
  title: 'DebNAS',
  description: 'DebNAS：一个开源生态驱动的 HomeNAS 解决方案',
  head: [
    ['link', { rel: 'icon', href: '/debnas-docs/favicon.ico' }],
    ['meta', { name: 'keywords', content: 'DebNAS, Debian, NAS, 开源, 家庭存储, 多媒体' }],
    ['meta', { name: 'description', content: 'DebNAS：一个开源生态驱动的 HomeNAS 解决方案' }]
  ],
  themeConfig: {
    logo: '/debian-logo.png',
    nav: [
      { text: '首页', link: '/' },
      { text: 'DebNAS 文档', link: '/guide/what-is-debnas/' },
      { text: 'Docker 教程', link: '/docker/add-a-proxy/' },
      { text: '关于', link: '/about/disclaimer/' }
    ],
    sidebar: {
      '/guide/': [
        {
          text: '介绍',
          collapsed: false,
          items: [
            { text: 'DebNAS 简介', link: '/guide/what-is-debnas/' },
            { text: '项目概览', link: '/guide/project-overview/' },
            { text: '成果展示', link: '/guide/achievement/' }
          ]
        },
        {
          text: '脚本部署',
          collapsed: false,
          items: [
            { text: '快速开始', link: '/guide/getting-started/' },
            {
              text: '功能指南',
              link: '/guide/script-introduction/',
              collapsed: false,
              items: [
                { text: '基础系统', link: '/guide/script-introduction/basic' },
                { text: '管理面板', link: '/guide/script-introduction/panel' },
                { text: '安全防护', link: '/guide/script-introduction/security' },
                { text: '容器管理', link: '/guide/script-introduction/containers' },
                { text: '通知服务', link: '/guide/script-introduction/notifications' },
                { text: '系统维护', link: '/guide/script-introduction/maintenance' },
                { text: '系统工具', link: '/guide/script-introduction/tools' },
                { text: '一键部署', link: '/guide/script-introduction/solutions' },
                { text: '关于项目', link: '/guide/script-introduction/about-project' }
              ]
            }
          ]
        },
        {
          text: '帮助与故障排除',
          collapsed: false,
          items: [
            { text: '遇到问题', link: '/guide/troubleshooting/' },
            { text: '常见问题', link: '/guide/faq-debnas/' }
          ]
        },
        {
          text: '进阶参考',
          collapsed: false,
          items: [
            { text: '高级参考', link: '/guide/advanced-reference/' }
          ]
        },
        {
          text: '手动部署',
          collapsed: false,
          items: [
            { text: '系统安装', link: '/guide/debian-minimal-installation/' },
            { text: '系统初始化', link: '/guide/system-init/' },
            { text: '安装管理面板', link: '/guide/install-cockpit/' },
            { text: '系统调优', link: '/guide/system-optimize/' },
            { text: '安全防护', link: '/guide/security/' },
            { text: '存储管理', link: '/guide/storage-management/' },
            { text: '安装 Docker', link: '/guide/install-docker/' }
          ]
        },
        {
          text: '扩展指南',
          collapsed: false,
          items: [
            { text: '虚拟机使用指南', link: '/guide/vm-usage/' },
            { text: '虚拟机安装群晖 DSM', link: '/guide/synology-vm/' },
            { text: '虚拟机安装 ImmortalWrt 软路由', link: '/guide/immortalwrt-vm-installation/' },
            { text: '启用 SMB 文件共享', link: '/guide/smb-sharing/' },
            { text: 'Nginx 反向代理限制境外 IP 访问', link: '/guide/nginx-foreign-ip-block/' },
            { text: 'Tailscale 内网穿透', link: '/guide/tailscale-tunnel-service/' }
          ]
        },
        {
          text: '安全防护指南',
          collapsed: false,
          items: [
            { text: '家庭 NAS 安全防护指南', link: '/guide/nas-security-guide/' }
          ]
        }
      ],
      '/docker/': [
        {
          text: '实用配置',
          collapsed: false,
          items: [
            { text: '配置代理', link: '/docker/add-a-proxy/' }
          ]
        },
        {
          text: '部署容器',
          collapsed: false,
          items: [
            {
              text: '容器管理',
              items: [
                { text: 'Dockge', link: '/docker/dockge/' },
                { text: 'Portainer', link: '/docker/portainer/' }
              ]
            },
            {
              text: '导航主页',
              items: [
                { text: 'Homepage', link: '/docker/homepage/' }
              ]
            },
            {
              text: '系统监控',
              items: [
                { text: 'Beszel', link: '/docker/beszel/' },
                { text: 'Grafana', link: '/docker/grafana/' }
              ]
            },
            {
              text: '网络访问',
              items: [
                { text: 'Nginx-UI', link: '/docker/nginx-ui/' }
              ]
            },
            {
              text: '文件管理',
              items: [
                { text: 'FileBrowser', link: '/docker/filebrowser/' }
              ]
            },
            {
              text: '影音娱乐',
              items: [
                { text: 'Jellyfin', link: '/docker/jellyfin/' },
                { text: 'MoviePilot', link: '/docker/moviepilot/' },
                { text: 'Navidrome', link: '/docker/navidrome/' }
              ]
            },
            {
              text: '下载服务',
              items: [
                { text: 'qBittorrent', link: '/docker/qbittorrent/' },
                { text: 'Transmission', link: '/docker/transmission/' }
              ]
            },
            {
              text: '照片管理',
              items: [
                { text: 'Immich', link: '/docker/immich/' }
              ]
            },
            {
              text: '轻量博客',
              items: [
                { text: 'Halo', link: '/docker/halo/' }
              ]
            },
            {
              text: '综合工具',
              items: [
                { text: 'Scrutiny', link: '/docker/scrutiny/' },
                { text: 'Chrome 浏览器', link: '/docker/chrome-browser/' }
              ]
            }
          ]
        }
      ],
      '/about/': [
        {
          text: '关于 DebNAS',
          items: [
            { text: '免责声明', link: '/about/disclaimer/' },
            { text: '支持与赞赏', link: '/about/support-and-appreciation/' }
          ]
        }
      ]
    },
    socialLinks: [
      { icon: 'github', link: 'https://github.com/kekylin/Debian-HomeNAS' },
      { icon: 'bilibili', link: 'https://space.bilibili.com/381396284' }
    ],
    footer: {
      message: '基于 <a href="https://www.gnu.org/licenses/gpl-3.0.html" target="_blank">GPL-3.0 许可</a> 发布',
      copyright: '版权所有 © 2020-至今 kekylin'
    },
    docFooter: {
      prev: '上一页',
      next: '下一页'
    },
    returnToTopLabel: '返回顶部',
    outline: {
      label: '本页目录'
    },
    darkModeSwitchLabel: '外观',
    sidebarMenuLabel: '菜单',
    lastUpdated: {
      text: '更新于'
    },
    search: {
      provider: 'local',
      options: {
        locales: {
          zh: {
            translations: {
              button: {
                buttonText: '搜索文档',
                buttonAriaLabel: '搜索文档'
              },
              modal: {
                noResultsText: '无法找到相关结果',
                resetButtonTitle: '清除查询条件',
                footer: {
                  selectText: '选择',
                  navigateText: '切换'
                }
              }
            }
          }
        }
      }
    }
  }
})
