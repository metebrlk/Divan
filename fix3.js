const fs = require('fs');

// 1. PROJECTS PAGE
let projContent = fs.readFileSync('app/(main)/projects/[projectId]/page.tsx', 'utf8');

if (!projContent.includes('react-hot-toast')) {
  projContent = projContent.replace('import {', 'import toast from "react-hot-toast";\nimport {');
}

projContent = projContent.replace(/toast\.error\(\)/g, 'toast.error("Bir hata oluştu")');
projContent = projContent.replace(/toast\.success\(\)/g, 'toast.success("Başarılı")');

// Move user state to before aiReport
const userState = '  const [user, setUser] = useState<any>(null);\n';
if (projContent.includes(userState)) {
  projContent = projContent.replace(userState, ''); // remove it completely first
  projContent = projContent.replace('  const [aiReport', userState + '  const [aiReport'); // add it before aiReport
}

fs.writeFileSync('app/(main)/projects/[projectId]/page.tsx', projContent);

// 2. TEAMS PAGE
let teamContent = fs.readFileSync('app/(main)/teams/[teamId]/page.tsx', 'utf8');
if (!teamContent.includes('react-hot-toast')) {
  teamContent = teamContent.replace('import {', 'import toast from "react-hot-toast";\nimport {');
}
teamContent = teamContent.replace(/toast\.error\(\)/g, 'toast.error("Bir hata oluştu")');
teamContent = teamContent.replace(/toast\.success\(\)/g, 'toast.success("Başarılı")');
fs.writeFileSync('app/(main)/teams/[teamId]/page.tsx', teamContent);

// 3. TEAMS MAIN PAGE
let teamsContent = fs.readFileSync('app/(main)/teams/page.tsx', 'utf8');
if (!teamsContent.includes('react-hot-toast')) {
  teamsContent = teamsContent.replace('import {', 'import toast from "react-hot-toast";\nimport {');
}
teamsContent = teamsContent.replace(/toast\.error\(\)/g, 'toast.error("Bir hata oluştu")');
teamsContent = teamsContent.replace(/toast\.success\(\)/g, 'toast.success("Başarılı")');
fs.writeFileSync('app/(main)/teams/page.tsx', teamsContent);
