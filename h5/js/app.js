import { register, start } from './router.js'
import home from './pages/home.js'
import book from './pages/book.js'
import coach from './pages/coach.js'
import mine from './pages/mine.js'

for (const m of [home, book, coach, mine]) register(m)
start()
