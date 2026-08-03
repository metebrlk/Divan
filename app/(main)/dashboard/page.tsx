'use client';

import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  ListTodo,
  TrendingUp,
  MessageSquare,
  UserPlus,
  FolderPlus,
  ArrowRight,
} from 'lucide-react';
import Link from 'next/link';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import {
  currentUser,
  teams,
  projects,
  boardColumns,
  recentActivities,
  getProjectsByTeamId,
  formatRelativeTime,
} from '@/app/lib/mockData';
import styles from './dashboard.module.css';

export default function DashboardPage() {
  // Calculate stats from mock data
  const allTasks = boardColumns.flatMap(col => col.tasks);
  const totalTasks = allTasks.length;
  const inProgressTasks = boardColumns.find(c => c.name === 'Devam Ediyor')?.tasks.length ?? 0;
  const completedTasks = boardColumns.find(c => c.name === 'Tamamlandı')?.tasks.length ?? 0;
  const overdueTasks = allTasks.filter(t => t.dueDate && new Date(t.dueDate) < new Date()).length;

  const myTasks = allTasks.filter(t => t.assignee?.id === currentUser.id);

  const stats = [
    { label: 'Toplam Görev', value: totalTasks, icon: ListTodo, color: '#6366f1', bgColor: 'rgba(99, 102, 241, 0.1)' },
    { label: 'Devam Eden', value: inProgressTasks, icon: Clock, color: '#f59e0b', bgColor: 'rgba(245, 158, 11, 0.1)' },
    { label: 'Tamamlanan', value: completedTasks, icon: CheckCircle2, color: '#14b8a6', bgColor: 'rgba(20, 184, 166, 0.1)' },
    { label: 'Geciken', value: overdueTasks, icon: AlertTriangle, color: '#ef4444', bgColor: 'rgba(239, 68, 68, 0.1)' },
  ];

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'task_completed': return <CheckCircle2 size={16} />;
      case 'task_created': return <ListTodo size={16} />;
      case 'comment_added': return <MessageSquare size={16} />;
      case 'member_joined': return <UserPlus size={16} />;
      case 'project_created': return <FolderPlus size={16} />;
      default: return <TrendingUp size={16} />;
    }
  };

  const getActivityColor = (type: string) => {
    switch (type) {
      case 'task_completed': return '#14b8a6';
      case 'task_created': return '#6366f1';
      case 'comment_added': return '#3b82f6';
      case 'member_joined': return '#f59e0b';
      case 'project_created': return '#ec4899';
      default: return '#64748b';
    }
  };

  const getPriorityClass = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'badge-danger';
      case 'high': return 'badge-warning';
      case 'medium': return 'badge-info';
      case 'low': return 'badge-success';
      default: return 'badge-neutral';
    }
  };

  const getPriorityLabel = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'Acil';
      case 'high': return 'Yüksek';
      case 'medium': return 'Orta';
      case 'low': return 'Düşük';
      default: return priority;
    }
  };

  return (
    <>
      <TopBar title={`Hoş geldin, ${currentUser.name.split(' ')[0]} 👋`} />
      <div className={styles.content}>
        {/* Stat Cards */}
        <div className={styles.statsGrid}>
          {stats.map((stat, index) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className={`${styles.statCard} animate-slide-up delay-${index + 1}`}>
                <div className={styles.statIcon} style={{ background: stat.bgColor, color: stat.color }}>
                  <Icon size={22} />
                </div>
                <div className={styles.statInfo}>
                  <span className={styles.statValue}>{stat.value}</span>
                  <span className={styles.statLabel}>{stat.label}</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className={styles.mainGrid}>
          {/* Left Column */}
          <div className={styles.leftCol}>
            {/* My Tasks */}
            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <h3>Bana Atanan Görevler</h3>
                <span className="text-tertiary text-sm">{myTasks.length} görev</span>
              </div>
              <div className={styles.taskList}>
                {myTasks.length > 0 ? myTasks.map((task) => (
                  <div key={task.id} className={styles.taskItem}>
                    <div className={`priority-dot priority-${task.priority}`} />
                    <div className={styles.taskInfo}>
                      <span className={styles.taskTitle}>{task.title}</span>
                      <span className={styles.taskMeta}>
                        {task.taskKey} • {task.status}
                        {task.dueDate && ` • ${new Date(task.dueDate).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}`}
                      </span>
                    </div>
                    <span className={`badge ${getPriorityClass(task.priority)}`}>
                      {getPriorityLabel(task.priority)}
                    </span>
                  </div>
                )) : (
                  <div className={styles.emptyTasks}>
                    <CheckCircle2 size={32} className="text-tertiary" />
                    <p className="text-secondary text-sm">Tüm görevler tamamlandı! 🎉</p>
                  </div>
                )}
              </div>
            </div>

            {/* Teams */}
            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <h3>Ekiplerim</h3>
                <Link href="/teams" className={styles.viewAll}>
                  Tümünü gör <ArrowRight size={14} />
                </Link>
              </div>
              <div className={styles.teamsGrid}>
                {teams.slice(0, 4).map((team) => (
                  <Link
                    key={team.id}
                    href={`/teams/${team.id}`}
                    className={styles.teamCard}
                  >
                    <div className={styles.teamIcon} style={{ background: team.color }}>
                      {team.name.charAt(0)}
                    </div>
                    <div className={styles.teamInfo}>
                      <span className={styles.teamName}>{team.name}</span>
                      <span className={styles.teamMeta}>
                        {team.members.length} üye • {getProjectsByTeamId(team.id).length} proje
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column - Activity Feed */}
          <div className={styles.rightCol}>
            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <h3>Son Aktiviteler</h3>
              </div>
              <div className={styles.activityFeed}>
                {recentActivities.map((activity) => (
                  <div key={activity.id} className={styles.activityItem}>
                    <div
                      className={styles.activityIcon}
                      style={{ background: `${getActivityColor(activity.type)}15`, color: getActivityColor(activity.type) }}
                    >
                      {getActivityIcon(activity.type)}
                    </div>
                    <div className={styles.activityContent}>
                      <div className={styles.activityUser}>
                        <div className={styles.activityAvatar} style={{ background: activity.user.color }}>
                          {activity.user.initials}
                        </div>
                        <span className={styles.activityUserName}>{activity.user.name}</span>
                      </div>
                      <p className={styles.activityMessage}>{activity.message}</p>
                      <span className={styles.activityTime}>{formatRelativeTime(activity.createdAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
