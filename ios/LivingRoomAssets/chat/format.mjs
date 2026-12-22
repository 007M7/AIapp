export const avatars = {
  xiaojing: 'media/express/000.webp',
  meu: 'meu/room/000.webp'
};
export const backgrounds = [['sky','晴空蓝'],['letter','奶油手账'],['lighthouse','深夜灯塔']];
export const moods=['抱抱','嗨','晚安','笑出声','想哭','加油','害羞','有主意了','送你一朵花','吃可颂'];
export function dateKey(date) {
  const pad=v=>String(v).padStart(2,'0');
  return date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate());
}
export const stamp = value => new Date(value).toTimeString().slice(0,5);
export function relativeDay(value) {
  const d=new Date(value), day=dateKey(d), now=new Date();
  if(day===dateKey(now)) return '今天';
  now.setDate(now.getDate()-1);
  if(day===dateKey(now))return '昨天';
  return (d.getFullYear()===new Date().getFullYear()?'':d.getFullYear()+'年')+(d.getMonth()+1)+'月'+d.getDate()+'日';
}
