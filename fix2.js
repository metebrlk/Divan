const fs = require('fs');
let content = fs.readFileSync('app/(main)/projects/[projectId]/page.tsx', 'utf8');

const userState = '  const [user, setUser] = useState<any>(null);\n';
content = content.replace(userState, ''); // remove it from wherever it is
content = content.replace('  const [aiReport', userState + '  const [aiReport'); // add it before aiReport

fs.writeFileSync('app/(main)/projects/[projectId]/page.tsx', content);
