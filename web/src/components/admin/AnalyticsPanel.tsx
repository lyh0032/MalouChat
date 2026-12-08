import { useEffect, useMemo, useState } from 'react'
import { Alert, Button, Card, Col, Empty, Input, Row, Select, Statistic, Table, Tag, theme } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import { useTranslation } from 'react-i18next'
import { analyticsEvents, loadAnalytics, type AnalyticsData, type AnalyticsRow } from '../../api/analytics'
import './AnalyticsPanel.css'

const colors = ['#1677ff','#13a879','#e49a24']

export default function AnalyticsPanel() {
  const { t, i18n } = useTranslation()
  const { token } = theme.useToken()
  const [days,setDays] = useState(7)
  const [event,setEvent] = useState<string>()
  const [deviceType,setDeviceType] = useState<string>()
  const [search,setSearch] = useState('')
  const [page,setPage] = useState(1)
  const [pageSize,setPageSize] = useState(20)
  const [revision,setRevision] = useState(0)
  const [data,setData] = useState<AnalyticsData>()
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError(false)
    void loadAnalytics({days,event,deviceType,search,page,pageSize},controller.signal)
      .then(result => { if (!controller.signal.aborted) setData(result) })
      .catch(() => { if (!controller.signal.aborted) { setError(true); setData(undefined) } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [days,event,deviceType,search,page,pageSize,revision])
  const dates = useMemo(() => {
    const today = new Date(Date.now()+8*3600000).toISOString().slice(0,10)
    return Array.from({length:days},(_,i) => new Date(Date.parse(today)-(days-1-i)*86400000).toISOString().slice(0,10))
  },[days,revision])
  const points = analyticsEvents.map(event => dates.map(day => data?.dates.find(x=>x.day===day && x.event===event)?.count ?? 0))
  const max = Math.ceil(Math.max(4,...points.flat())/4)*4
  const x = (i:number) => 48 + i * 520 / Math.max(1,dates.length-1)
  const y = (n:number) => 150 - n/max*126
  const labelEvent = (value:string) => t('analytics.'+value)
  const labelDevice = (value:string) => t('analytics.'+value)
  const formatTime = (value:string) => new Intl.DateTimeFormat(i18n.language,{dateStyle:'short',timeStyle:'medium',timeZone:'Asia/Shanghai'}).format(new Date(value))
  const distribution = (items: {name:string;count:number}[], translate:boolean) => {
    const total = items.reduce((sum,item)=>sum+item.count,0)
    return items.length ? items.slice().sort((a,b)=>b.count-a.count).map(item => (
      <div className="analytics-distribution-row" key={item.name}>
        <span>{translate || item.name==='unknown' ? labelDevice(item.name) : item.name}</span>
        <div className="analytics-bar"><div style={{width: `${item.count/total*100}%`,background:token.colorPrimary}}/></div>
        <span>{item.count} · {Math.round(item.count/total*100)}%</span>
      </div>
    )) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE}/>
  }
  return <section className="model-section analytics-panel" id="analytics">
    <div className="section-heading"><div><h2>{t('analytics.title')}</h2><p>{t('analytics.description')}</p></div></div>
    <div className="analytics-filters">
      <Select aria-label={t('analytics.range')} value={days} onChange={v=>{setDays(v);setPage(1)}} options={[1,7,30,90].map(value=>({value,label:t('analytics.days',{count:value})}))}/>
      <Button icon={<ReloadOutlined/>} loading={loading} onClick={()=>setRevision(v=>v+1)}>{t('analytics.refresh')}</Button>
    </div>
    {error && <Alert type="error" showIcon message={t('analytics.loadError')}/>}
    <Row gutter={[12,12]}>
      {analyticsEvents.map((item,i)=><Col key={item} xs={24} sm={8}><Card size="small" loading={loading && !data}>
        <Statistic title={labelEvent(item)} value={data?.counts.find(x=>x.event===item)?.count ?? 0} styles={{content:{color:colors[i]}}}/>
        <span className="analytics-muted">{t(item==='guest_login_success'?'analytics.uniqueAccounts':'analytics.uniqueVisitors')}: {data?.unique.find(x=>x.event===item)?.count ?? 0}</span>
      </Card></Col>)}
    </Row>
    <Card size="small" title={t('analytics.trend')} loading={loading && !data}>
      <div className="analytics-legend">{analyticsEvents.map((item,i)=><span key={item}><i style={{background:colors[i]}}/>{labelEvent(item)}</span>)}</div>
      <svg className="analytics-trend" viewBox="0 0 600 180" role="img" aria-label={t('analytics.trend')}>
        {[0,1,2,3,4].map(i=><g key={i}><line x1="48" x2="568" y1={y(max*i/4)} y2={y(max*i/4)} stroke={token.colorBorderSecondary} strokeDasharray="4 4"/><text x="40" y={y(max*i/4)+4} textAnchor="end" fontSize="11" fill={token.colorTextSecondary}>{Number((max*i/4).toFixed(1))}</text></g>)}
        {points.map((series,i)=><g key={i}><polyline points={series.map((n,j)=>`${x(j)},${y(n)}`).join(' ')} fill="none" stroke={colors[i]} strokeWidth="2"/>{series.map((n,j)=><circle key={j} cx={x(j)} cy={y(n)} r={dates.length>30?2:3} fill={colors[i]}><title>{dates[j]} · {labelEvent(analyticsEvents[i])}: {n}</title></circle>)}</g>)}
        {dates.map((date,i)=>(i===0||i===dates.length-1||i%Math.ceil(dates.length/6)===0)&&<text key={date} x={x(i)} y="171" textAnchor="middle" fontSize="11" fill={token.colorTextSecondary}>{date.slice(5)}</text>)}
      </svg>
    </Card>
    <Row gutter={[12,12]}>
      <Col xs={24} md={12}><Card size="small" title={t('analytics.deviceDistribution')} loading={loading&&!data}>{distribution(data?.devices??[],true)}</Card></Col>
      <Col xs={24} md={12}><Card size="small" title={t('analytics.osDistribution')} loading={loading&&!data}>{distribution(data?.os??[],false)}</Card></Col>
    </Row>
    <Card size="small" title={t('analytics.details')}>
      <div className="analytics-filters">
        <Select aria-label={t('analytics.event')} allowClear placeholder={t('analytics.allEvents')} value={event} onChange={v=>{setEvent(v);setPage(1)}} options={analyticsEvents.map(value=>({value,label:labelEvent(value)}))}/>
        <Select aria-label={t('analytics.device')} allowClear placeholder={t('analytics.allDevices')} value={deviceType} onChange={v=>{setDeviceType(v);setPage(1)}} options={['desktop','mobile','tablet','unknown'].map(value=>({value,label:labelDevice(value)}))}/>
        <Input.Search allowClear placeholder={t('analytics.search')} aria-label={t('analytics.search')} maxLength={100} onSearch={v=>{setSearch(v.trim());setPage(1)}} style={{maxWidth:300}}/>
      </div>
      <Table<AnalyticsRow> size="small" rowKey="id" loading={loading} dataSource={error?[]:data?.rows??[]} scroll={{x:1630}}
        pagination={{current:page,pageSize,total:error?0:data?.total??0,showSizeChanger:true,pageSizeOptions:[20,50,100],onChange:(p,s)=>{setPage(s===pageSize?p:1);setPageSize(s)}}}
        columns={[
          {title:t('analytics.time'),dataIndex:'createdAt',width:180,render:formatTime},
          {title:t('analytics.event'),dataIndex:'event',width:150,render:v=><Tag color={colors[analyticsEvents.indexOf(v)]}>{labelEvent(v)}</Tag>},
          {title:'IP',dataIndex:'ip',width:180,render:v=>v??'—'},
          {title:t('analytics.device'),dataIndex:'deviceType',width:100,render:labelDevice},
          {title:t('analytics.os'),width:145,render:(_,r)=>[r.os,r.osVersion].filter(Boolean).join(' ')||'—'},
          {title:t('analytics.browser'),width:145,render:(_,r)=>[r.browser,r.browserVersion].filter(Boolean).join(' ')||'—'},
          {title:t('analytics.path'),dataIndex:'path',width:120,render:v=>v??'—'},
          {title:t('analytics.visitorId'),dataIndex:'visitorId',width:270,ellipsis:true,render:v=>v??'—'},
          {title:t('analytics.userId'),dataIndex:'userId',width:220,ellipsis:true,render:v=>v??'—'},
          {title:t('analytics.guestStatus'),width:120,render:(_,r)=>r.metadata?.guestCreated===true?t('analytics.newGuest'):r.metadata?.guestCreated===false?t('analytics.returningGuest'):'—'}
        ]}/>
    </Card>
    <p className="analytics-muted">{t('analytics.retention')}</p>
  </section>
}
