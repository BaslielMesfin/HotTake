'use client';
export default function ErrorPage({retry}:{retry:()=>void}){return <main className="connection-error"><h1>Something went wrong</h1><p>Please try again. Your saved changes are kept.</p><button className="primary" onClick={retry}>Try again</button><p><a href="/">Back to the feed</a></p></main>}
