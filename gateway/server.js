import mysql from 'mysql2/promise'
import { makeApp } from './app.js'
if (!process.env.DB_PASSWORD) throw Error('Defina DB_PASSWORD.')
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: 'myuser',
  database: 'mydatabase',
  password: process.env.DB_PASSWORD,
  connectionLimit: 5,
})
makeApp(pool, process.env.BACKEND || 'http://localhost:8080').listen(
  3000,
  process.env.BIND || '127.0.0.1',
  () => console.log('EasyInvest em http://localhost:3000'),
)
