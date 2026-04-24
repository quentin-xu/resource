import { register, start } from './router.js'
import home from './pages/home.js'
import book from './pages/book.js'
import coach from './pages/coach.js'
import mall from './pages/mall.js'
import activity from './pages/activity.js'
import mine from './pages/mine.js'
import workbench from './pages/workbench.js'

for (const m of [home, book, coach, mall, activity, mine, workbench]) register(m)
start()
