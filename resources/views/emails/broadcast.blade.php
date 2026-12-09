@component('mail::message')
    {!! $renderedBody !!}

    @include('emails.partials.email-preference-footer')
@endcomponent