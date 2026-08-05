const fs = require('fs');
let content = fs.readFileSync('app/(main)/projects/[projectId]/page.tsx', 'utf8');

if (!content.includes('react-hot-toast')) {
  content = content.replace('import {', 'import toast from "react-hot-toast";\nimport {');
}

content = content.replace(/toast\.error\(\)/g, 'toast.error("Bir hata oluştu")');
content = content.replace(/toast\.success\(\)/g, 'toast.success("Başarılı")');

const userState = '  const [user, setUser] = useState<any>(null);\n';
if (content.includes(userState)) {
  content = content.replace(userState, '');
  content = content.replace('  const [accessError', userState + '  const [accessError');
}

fs.writeFileSync('app/(main)/projects/[projectId]/page.tsx', content);

let teamContent = fs.readFileSync('app/(main)/teams/[teamId]/page.tsx', 'utf8');
teamContent = teamContent.replace(/toast\.error\(\)/g, 'toast.error("Bir hata oluştu")');
teamContent = teamContent.replace(/toast\.success\(\)/g, 'toast.success("Başarılı")');
fs.writeFileSync('app/(main)/teams/[teamId]/page.tsx', teamContent);
