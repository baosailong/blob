import { useMemo, useState } from 'react'
import './App.css'

const QQ_APP_ID = import.meta.env.VITE_QQ_APP_ID || ''
const QQ_REDIRECT_URI = import.meta.env.VITE_QQ_REDIRECT_URI || window.location.origin
const GITHUB_CLIENT_ID = import.meta.env.VITE_GITHUB_CLIENT_ID || ''
const GITHUB_REDIRECT_URI = import.meta.env.VITE_GITHUB_REDIRECT_URI || window.location.origin
const AUTH_STORAGE_KEY = 'pixel-island-auth'
const VOTE_STORAGE_KEY = 'pixel-island-votes'
const QQ_OAUTH_STATE_KEY = 'pixel-island-qq-state'
const GITHUB_OAUTH_STATE_KEY = 'pixel-island-github-state'

const posts = [
  {
    title: 'Building Small Tools That Keep Paying Rent',
    category: '工程笔记',
    date: 'Jun 6, 2026',
    excerpt: '把重复劳动做成小工具，让它们安静地替你值班。',
  },
  {
    title: 'A Field Guide to Calm Debugging',
    category: '排障手册',
    date: 'May 28, 2026',
    excerpt: '把事故现场慢下来，找到真正的入口和最稳的下一步。',
  },
  {
    title: 'Notes From a Week of React Refactors',
    category: 'React',
    date: 'May 19, 2026',
    excerpt: '组件边界、状态归属，以及那些让代码更容易改的小命名。',
  },
]

const places = [
  {
    id: 'journal',
    label: '冒险日志',
    icon: '📜',
    x: '36%',
    y: '30%',
    hint: '文章与开发记录',
    level: 'Lv.1',
    status: '新任务',
  },
  {
    id: 'monitor',
    label: '服务监控',
    icon: '🛡',
    x: '64%',
    y: '27%',
    hint: '真实 Grafana 大盘',
    level: 'Lv.5',
    status: '在线',
  },
  {
    id: 'stack',
    label: '技术栈塔',
    icon: '🏰',
    x: '73%',
    y: '66%',
    hint: '监控系统组成',
    level: 'Lv.3',
    status: '建造中',
  },
  {
    id: 'contact',
    label: '通讯站',
    icon: '📡',
    x: '34%',
    y: '70%',
    hint: '订阅与联系',
    level: 'Lv.2',
    status: '可访问',
  },
  {
    id: 'vote',
    label: '投票广场',
    icon: '🗳',
    x: '50%',
    y: '45%',
    hint: 'OAuth 登录后投票',
    level: 'Lv.4',
    status: '开放',
  },
]

const voteOptions = [
  {
    id: 'survival',
    title: '求生之路周末联机',
    description: '把服务器留给 L4D2，安排固定车队、语音和战役轮换。',
    baseVotes: 18,
  },
  {
    id: 'minecraft',
    title: 'Minecraft 建筑季',
    description: '开一季轻量生存服，主线是岛屿营地和公共工程。',
    baseVotes: 13,
  },
  {
    id: 'party',
    title: '休闲派对游戏夜',
    description: '收集大家想玩的小游戏，优先低门槛、短局制。',
    baseVotes: 9,
  },
]

const stack = [
  'Prometheus 指标采集',
  'Grafana 游戏服大盘',
  'Node Exporter 主机状态',
  'cAdvisor 容器指标',
  'Source Query 游戏服探测',
]

const readJsonStorage = (key, fallback) => {
  try {
    const value = window.localStorage.getItem(key)
    return value ? JSON.parse(value) : fallback
  } catch {
    return fallback
  }
}

const oauthProviders = {
  qq: {
    name: 'QQ',
    appId: QQ_APP_ID,
    redirectUri: QQ_REDIRECT_URI,
    stateKey: QQ_OAUTH_STATE_KEY,
    missingMessage: '请先在构建环境配置 VITE_QQ_APP_ID，然后重新构建前端。',
    receivedMessage: '已收到 QQ OAuth 回调。接入后端后可在服务端换取 openid 和头像昵称。',
    getAuthorizeUrl: (state) => {
      const params = new URLSearchParams({
        response_type: 'code',
        client_id: QQ_APP_ID,
        redirect_uri: QQ_REDIRECT_URI,
        state,
      })
      return `https://graph.qq.com/oauth2.0/authorize?${params.toString()}`
    },
  },
  github: {
    name: 'GitHub',
    appId: GITHUB_CLIENT_ID,
    redirectUri: GITHUB_REDIRECT_URI,
    stateKey: GITHUB_OAUTH_STATE_KEY,
    missingMessage: '请先在 GitHub OAuth App 中创建应用，并配置 VITE_GITHUB_CLIENT_ID。',
    receivedMessage: '已收到 GitHub OAuth 回调。接入后端后可在服务端换取 access_token 和 GitHub 用户资料。',
    getAuthorizeUrl: (state) => {
      const params = new URLSearchParams({
        client_id: GITHUB_CLIENT_ID,
        redirect_uri: GITHUB_REDIRECT_URI,
        scope: 'read:user',
        state,
      })
      return `https://github.com/login/oauth/authorize?${params.toString()}`
    },
  },
}

const getCallbackProvider = (state) =>
  Object.entries(oauthProviders).find(([, provider]) => {
    const expectedState = window.localStorage.getItem(provider.stateKey)
    return expectedState && expectedState === state
  })

const readOauthCallback = () => {
  const params = new URLSearchParams(window.location.search)
  const code = params.get('code')
  const state = params.get('state')

  if (!code) {
    return null
  }

  const providerEntry = getCallbackProvider(state)
  if (!providerEntry) {
    return {
      page: 'vote',
      message: 'OAuth 登录状态校验失败，请重新登录。',
      user: readJsonStorage(AUTH_STORAGE_KEY, null),
    }
  }

  const [providerId, provider] = providerEntry
  const user = {
    id: `${providerId}-${state || code.slice(0, 8)}`,
    name: `${provider.name} 登录用户`,
    provider: provider.name,
    code,
  }

  window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user))
  window.localStorage.removeItem(provider.stateKey)
  window.history.replaceState({}, '', window.location.pathname)

  return {
    page: 'vote',
    message: provider.receivedMessage,
    user,
  }
}

const getVoteTotals = (votes) =>
  voteOptions.map((option) => ({
    ...option,
    votes: option.baseVotes + Object.values(votes).filter((choice) => choice === option.id).length,
  }))

function App() {
  const [oauthCallback] = useState(() => readOauthCallback())
  const [page, setPage] = useState(oauthCallback?.page || 'map')
  const [transition, setTransition] = useState(null)
  const [authUser, setAuthUser] = useState(() => oauthCallback?.user || readJsonStorage(AUTH_STORAGE_KEY, null))
  const [votes, setVotes] = useState(() => readJsonStorage(VOTE_STORAGE_KEY, {}))
  const [authMessage, setAuthMessage] = useState(oauthCallback?.message || '')
  const place = places.find((item) => item.id === page)
  const isMap = page === 'map'
  const voteTotals = useMemo(() => getVoteTotals(votes), [votes])
  const totalVotes = voteTotals.reduce((sum, option) => sum + option.votes, 0)
  const userVote = authUser ? votes[authUser.id] : null

  const travelTo = (nextPage) => {
    if (nextPage === page) {
      return
    }
    const target = places.find((item) => item.id === nextPage)
    setTransition(target?.label || '返回地图')
    window.setTimeout(() => {
      setPage(nextPage)
    }, 220)
    window.setTimeout(() => {
      setTransition(null)
    }, 720)
  }

  const startOauthLogin = (providerId) => {
    const provider = oauthProviders[providerId]
    if (!provider?.appId) {
      setAuthMessage(provider?.missingMessage || '请先配置 OAuth Client ID。')
      return
    }

    const state = window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`
    window.localStorage.setItem(provider.stateKey, state)
    window.location.href = provider.getAuthorizeUrl(state)
  }

  const signOut = () => {
    setAuthUser(null)
    window.localStorage.removeItem(AUTH_STORAGE_KEY)
    setAuthMessage('')
  }

  const submitVote = (optionId) => {
    if (!authUser) {
      setAuthMessage('请先使用 QQ 或 GitHub 登录，再为喜欢的活动投票。')
      return
    }

    const nextVotes = {
      ...votes,
      [authUser.id]: optionId,
    }
    setVotes(nextVotes)
    window.localStorage.setItem(VOTE_STORAGE_KEY, JSON.stringify(nextVotes))
    setAuthMessage('投票已记录，你可以在截止前改投。')
  }

  return (
    <main className="game-shell">
      <header className="game-header">
        <button type="button" className="brand" onClick={() => travelTo('map')}>
          <span>🏝</span>
          像素营地
        </button>
        <div className="resource-bar" aria-label="玩家资源">
          <span>⭐ 1280</span>
          <span>🪙 860</span>
          <span>💎 24</span>
        </div>
        <nav aria-label="地图导航">
          {places.map((item) => (
            <button type="button" key={item.id} onClick={() => travelTo(item.id)}>
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <div className={`screen-frame ${transition ? 'is-traveling' : ''}`} key={isMap ? 'map' : page}>
      {isMap ? (
        <section className="map-screen" aria-label="岛屿地图">
          <div className="intro">
            <div className="player-card">
              <div className="avatar">船长</div>
              <div>
                <strong>岛主 Bao</strong>
                <span>声望 12 / 探索 68%</span>
              </div>
            </div>
            <p>Cartoon Game Blog</p>
            <h1>欢迎来到像素岛。</h1>
            <span>点击岛上的地点进入不同页面</span>
            <div className="daily-quest">
              <strong>今日任务</strong>
              <p>巡查服务监控塔，并收集一篇冒险日志。</p>
              <div><i style={{ width: '62%' }}></i></div>
            </div>
          </div>

          <div className="island-map">
            <div className="map-nameplate">
              <strong>Pixel Island</strong>
              <span>Season 01</span>
            </div>
            <div className="wave wave-one"></div>
            <div className="wave wave-two"></div>
            <div className="island-shore"></div>
            <div className="island-grass"></div>
            <div className="palm palm-a"></div>
            <div className="palm palm-b"></div>
            <div className="beach-ball"></div>
            <div className="swim-ring"></div>
            <div className="little-person person-a"></div>
            <div className="little-person person-b"></div>
            <div className="shell shell-a"></div>
            <div className="shell shell-b"></div>
            <img className="gen-asset asset-palm-islet" src="./asset-palm-islet.png" alt="" />
            <img className="gen-asset asset-explorer" src="./asset-explorer.png" alt="" />
            <img className="gen-asset asset-treasure" src="./asset-treasure.png" alt="" />
            <img className="gen-asset asset-boat" src="./asset-boat.png" alt="" />
            <div className="river"></div>
            <div className="road road-one"></div>
            <div className="road road-two"></div>
            <div className="forest forest-a"></div>
            <div className="forest forest-b"></div>
            <div className="mountain mountain-a"></div>
            <div className="mountain mountain-b"></div>
            <div className="lake"></div>
            <aside className="quest-panel" aria-label="岛屿任务">
              <strong>任务列表</strong>
              <button type="button" onClick={() => travelTo('monitor')}>检查服务监控</button>
              <button type="button" onClick={() => travelTo('journal')}>阅读最新日志</button>
              <button type="button" onClick={() => travelTo('stack')}>升级技术栈塔</button>
              <button type="button" onClick={() => travelTo('vote')}>参与活动投票</button>
            </aside>

            {places.map((item) => (
              <button
                type="button"
                className={`map-place ${item.id}`}
                key={item.id}
                style={{ left: item.x, top: item.y }}
                onClick={() => travelTo(item.id)}
              >
                <span className="place-status">{item.status}</span>
                <span className="place-icon">{item.icon}</span>
                <span className="place-label">{item.label}</span>
                <span className="place-level">{item.level}</span>
                <small>{item.hint}</small>
              </button>
            ))}
            <div className="action-dock" aria-label="快捷操作">
              {places.map((item) => (
                <button type="button" key={item.id} onClick={() => travelTo(item.id)}>
                  <span>{item.icon}</span>
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      ) : (
        <section className={`page-card ${page}`}>
          <button type="button" className="back-button" onClick={() => travelTo('map')}>
            ← 返回地图
          </button>
          <p className="page-kicker">{place?.label}</p>

          {page === 'journal' && (
            <>
              <h1>冒险日志</h1>
              <div className="quest-list">
                {posts.map((post) => (
                  <article className="quest-card" key={post.title}>
                    <span>{post.category}</span>
                    <h2>{post.title}</h2>
                    <p>{post.excerpt}</p>
                    <small>{post.date}</small>
                  </article>
                ))}
              </div>
            </>
          )}

          {page === 'monitor' && (
            <>
              <h1>服务监控塔</h1>
              <div className="monitor-board">
                <div>
                  <strong>真实监控已部署</strong>
                  <p>Grafana 里能看到主机、容器、Prometheus target，以及求生之路服务器探测指标。</p>
                </div>
                <a href="/grafana/d/game-server-overview/game-server-overview">打开监控大盘</a>
              </div>
            </>
          )}

          {page === 'stack' && (
            <>
              <h1>技术栈塔</h1>
              <div className="stack-grid">
                {stack.map((item, index) => (
                  <div className="stack-tile" key={item}>
                    <span>{index + 1}</span>
                    <strong>{item}</strong>
                  </div>
                ))}
              </div>
            </>
          )}

          {page === 'contact' && (
            <>
              <h1>通讯站</h1>
              <form className="contact-form">
                <label htmlFor="email">邮箱</label>
                <input id="email" type="email" placeholder="you@example.com" />
                <button type="submit">订阅营地广播</button>
              </form>
            </>
          )}

          {page === 'vote' && (
            <>
              <h1>投票广场</h1>
              <div className="vote-layout">
                <section className="auth-panel" aria-label="OAuth 登录状态">
                  <div>
                    <span className="auth-badge">{authUser ? authUser.provider : 'OAuth'}</span>
                    <strong>{authUser ? authUser.name : '游客模式'}</strong>
                    <p>
                      {authUser
                        ? '已允许投票。正式接入后端后，这里会展示账号昵称与头像。'
                        : '使用 QQ 或 GitHub 登录后，每个账号只保留一张有效票。'}
                    </p>
                  </div>
                  <div className="auth-actions">
                    {authUser ? (
                      <button type="button" onClick={signOut}>退出登录</button>
                    ) : (
                      <>
                        <button type="button" onClick={() => startOauthLogin('qq')}>QQ 登录</button>
                        <button type="button" onClick={() => startOauthLogin('github')}>GitHub 登录</button>
                      </>
                    )}
                  </div>
                  {authMessage && <p className="auth-message">{authMessage}</p>}
                </section>

                <section className="vote-panel" aria-label="活动投票">
                  <div className="vote-summary">
                    <strong>下一期服务器活动</strong>
                    <span>{totalVotes} 票</span>
                  </div>
                  <div className="vote-options">
                    {voteTotals.map((option) => {
                      const percent = totalVotes ? Math.round((option.votes / totalVotes) * 100) : 0
                      const selected = userVote === option.id

                      return (
                        <article className={`vote-card ${selected ? 'is-selected' : ''}`} key={option.id}>
                          <div className="vote-card-head">
                            <h2>{option.title}</h2>
                            <strong>{option.votes} 票</strong>
                          </div>
                          <p>{option.description}</p>
                          <div className="vote-meter" aria-label={`${option.title} 当前 ${percent}%`}>
                            <i style={{ width: `${percent}%` }}></i>
                          </div>
                          <button type="button" onClick={() => submitVote(option.id)}>
                            {selected ? '已投票' : '投给它'}
                          </button>
                        </article>
                      )
                    })}
                  </div>
                </section>
              </div>
            </>
          )}
        </section>
      )}
      </div>

      {transition && (
        <div className="travel-overlay" aria-live="polite">
          <div className="travel-card">
            <span>🛶</span>
            <strong>前往 {transition}</strong>
          </div>
        </div>
      )}
    </main>
  )
}

export default App
