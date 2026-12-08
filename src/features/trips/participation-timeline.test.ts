import { expect, it } from 'vitest'
import { participationTimeline } from './participation-timeline'

it('keeps the full trip-local participation range and marks late starts, departures, and future access', () => {
  const result = participationTimeline({start_date:'2026-12-08',end_date:'2026-12-13',timezone:'Asia/Kolkata'}, [
    {id:'aman',effective_from:'2026-12-06T20:00:00Z',effective_until:null,status:'active'},
    {id:'riya',effective_from:'2026-12-07T18:30:00Z',effective_until:'2026-12-10T18:30:00Z',status:'active'},
    {id:'karan',effective_from:'2026-12-07T18:30:00Z',effective_until:'2026-12-08T18:30:00Z',status:'left'},
    {id:'neha',effective_from:'2026-12-10T18:30:00Z',effective_until:'2026-12-15T18:30:00Z',status:'active'},
  ], Date.parse('2026-12-10T00:00:00Z'))
  expect(result).toMatchObject({first:'2026-12-07',last:'2026-12-16',travelOffset:10,travelWidth:60})
  expect(result.rows).toMatchObject([
    {id:'aman',status:'Active',late:false},
    {id:'riya',status:'Departure scheduled',early:true,end:'2026-12-11'},
    {id:'karan',status:'Departed',early:true,end:'2026-12-09'},
    {id:'neha',status:'Starts later',late:true,start:'2026-12-11',startDay:4,end:'2026-12-16'},
  ])
})
