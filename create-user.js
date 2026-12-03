// usage: DATABASE_URL=... node create-user.js username password [admin|viewer]
const {Pool}=require('pg');const bcrypt=require('bcryptjs');
const [,,u,p,role='viewer']=process.argv;
new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}}).query('INSERT INTO users(username,hash,role) VALUES($1,$2,$3) ON CONFLICT (username) DO UPDATE SET hash=$2, role=$3',[u,bcrypt.hashSync(p,10),role]).then(()=>{console.log('ok');process.exit()});
