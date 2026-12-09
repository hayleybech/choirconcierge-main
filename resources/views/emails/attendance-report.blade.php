<x-mail::message>
# Attendance Report
## {{ $event->title }}

<img src="{{ global_asset('/img/email/calendar-day.png') }}" alt="Date" height="16px"> **{{ $event->start_date->toDayDateTimeString() }}**

The following attendance has been recorded for **{{ $event->title }}**:

<table width="100%" cellpadding="0" cellspacing="0">
    <tr>
        <td width="50%" style="padding-right: 15px; padding-bottom: 15px;">
            <img src="{{ global_asset('/img/email/check.png') }}" alt="Present" height="16px" style="vertical-align: middle;"> <span style="color: #10b981; font-weight: bold;">Present</span>: {{ $attendance_summary['present'] }}
        </td>
        <td width="50%" style="padding-bottom: 15px;">
            <img src="{{ global_asset('/img/email/alarm-snooze.png') }}" alt="Late" height="16px" style="vertical-align: middle;"> <span style="color: #eab308; font-weight: bold;">Late</span>: {{ $attendance_summary['late'] }}
        </td>
    </tr>
    <tr>
        <td width="50%" style="padding-right: 15px; padding-bottom: 15px;">
            <img src="{{ global_asset('/img/email/times.png') }}" alt="Absent" height="16px" style="vertical-align: middle;"> <span style="color: #ef4444; font-weight: bold;">Absent</span>: {{ $attendance_summary['absent'] }}
        </td>
        <td width="50%" style="padding-bottom: 15px;">
            <img src="{{ global_asset('/img/email/alarm-exclamation.png') }}" alt="Very Late" height="16px" style="vertical-align: middle;"> <span style="color: #f97316; font-weight: bold;">Very Late</span>: {{ $attendance_summary['very_late'] }}
        </td>
    </tr>
</table>

<p style="text-align: center; margin-top: 0;"><small>{{ $attendance_summary['reasons_given'] }} {{ $attendance_summary['reasons_given'] === 1 ? 'singer gave' : 'singers gave' }} a reason for their absence/lateness.</small></p>

@if($absent_singers->isNotEmpty())
<h2>Absent Singers</h2>
@foreach($absent_singers as $ensemble => $voice_parts)
@if($show_ensembles)
<h3>{{ $ensemble }}</h3>
@endif
@foreach($voice_parts as $title => $data)
<h4 style="margin-bottom: 8px;">{{ $title }}</h4>
@foreach($data['singers'] as $membership)
@php
    $attendance = $membership->attendances->first();
@endphp
<div style="display: flex; align-items: center; margin-bottom: 4px;">
    <img src="{{ url($membership->user->getAvatarUrl('thumb')) }}" width="24" height="24" style="border-radius: 5px; margin-right: 8px;" alt="{{ $membership->user->name }}">
    <span>
        <strong>{{ $membership->user->name }}</strong>
        @if($attendance)
            <br><small style="color: #64748b;">{{ $attendance->label }}@if($attendance->absent_reason) &middot; {{ $attendance->absent_reason }}@endif</small>
        @endif
    </span>
</div>
@endforeach
@endforeach
@endforeach
@endif

<x-mail::button :url="$url">
View Full Report
</x-mail::button>

<small>This email is triggered automatically for QR Code and Kiosk events. It is sent to members with the "View Attendance" permission.</small>

@if($emailPreferenceLinks ?? false)
@include('emails.partials.email-preference-footer')
@endif
</x-mail::message>
