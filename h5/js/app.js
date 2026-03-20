import { register, start } from './router.js'
import home from './pages/home.js'
import book from './pages/book.js'
import coach from './pages/coach.js'
import mall from './pages/mall.js'
import mine from './pages/mine.js'

for (const m of [home, book, coach, mall, mine]) register(m)
start()
