import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';
import jwt from 'jsonwebtoken';

const app = express();
app.use(cors());
app.use(express.json({limit: '2mb'}));

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

// API 1: Đăng ký mặt
app.post('/register-face', async (req,res)=>{
  const {mssv, descriptor} = req.body;
  await supabase.from('users').update({face_descriptor: descriptor}).eq('mssv', mssv);
  res.json({ok:true});
});

// API 2: Điểm danh bằng phone GV
app.post('/attendance/checkin', async (req,res)=>{
  const {descriptor, session_id} = req.body;
  const {data} = await supabase.rpc('match_face', {query_embedding: descriptor, match_threshold: 0.6});
  if(!data.length) return res.json({success:false});
  await supabase.from('attendance_logs').insert({session_id, user_id: data[0].id, confidence: data[0].similarity});
  res.json({success:true, name: data[0].full_name});
});

// API 3: Face Login thi
app.post('/auth-face', async (req,res)=>{
  const {descriptor, session_id} = req.body;
  const {data} = await supabase.rpc('match_face', {query_embedding: descriptor, match_threshold: 0.6});
  if(!data.length) return res.status(401).json({error:'No match'});
  // Check đã điểm danh chưa
  const {data:att} = await supabase.from('attendance_logs').select().eq('session_id',session_id).eq('user_id',data[0].id).single();
  if(!att) return res.status(403).json({error:'Chưa điểm danh'});
  const token = jwt.sign({userId:data[0].id}, process.env.JWT_SECRET, {expiresIn:'2h'});
  res.json({token, user:data[0]});
});

// API 4: Nộp bài
app.post('/submit', async (req,res)=>{
  const {session_id, userId, answers} = req.body;
  await supabase.from('submissions').upsert({session_id, user_id:userId, answers});
  res.json({ok:true});
});

app.listen(process.env.PORT, ()=>console.log('API running'));