"use client"

import useCurrentUser from '@/services/supabase/hooks/useCurrentUser'
import Link from 'next/link'
import { Button } from './button'
import { LogoutButton } from '@/services/supabase/components/logout-button'

function Navbar() {

const {isLoading,user} = useCurrentUser()

return (
    <div className='border-b bg-background h-header pt-3'>
        <nav className='container mx-auto px-4 flex justify-between items-center'>
            <Link className='text-xl font-bold' href="/">Chatter_Hall</Link>
            {isLoading || user == null ? 
            <Button asChild>
                <Link href={"/auth/login"}>Sign In</Link>
            </Button>:
            <div className='flex items-center gap-2'>
                <span className='text-sm text-muted-foreground'>{user.user_metadata?.preferred_username || user.email}</span>
                <LogoutButton/ >
            </div>
            }
        </nav>
    </div>
)
}

export default Navbar