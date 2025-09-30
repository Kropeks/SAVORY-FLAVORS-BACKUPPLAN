'use client';

import Link from 'next/link';
import { useTheme } from 'next-themes';
import { Sun, Moon, Menu, X, ChefHat, LogIn, ChevronRight, ArrowRight, MessageCircle, Gamepad2, Utensils, User, ChevronDown } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useSession, signOut as nextAuthSignOut } from 'next-auth/react';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';

// Dynamically import the MemoryGame component with no SSR
const MemoryGame = dynamic(() => import('./games/MemoryGame'), {
  ssr: false,
});

export default function Header() {
  // Hooks must be called unconditionally at the top level
  const { data: session, status, update } = useSession();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isScrolled, setIsScrolled] = useState(false);
  const [showMemoryGame, setShowMemoryGame] = useState(false);
  const [gameOpen, setGameOpen] = useState(false);
  const [gameScore, setGameScore] = useState(0);
  const [gameMode, setGameMode] = useState(null);
  const userMenuRef = useRef(null);
  const router = useRouter();

  // Require authentication function
  const requireAuth = (feature) => {
    const confirmLogin = confirm(`Please sign in to ${feature}. Do you want to log in now?`);
    if (confirmLogin) {
      router.push(`/auth/login?callbackUrl=${encodeURIComponent(window.location.pathname)}`);
    }
  };

  // Handle session state
  useEffect(() => {
    const checkSession = async () => {
      if (status === 'loading') return;
      
      setIsLoading(true);
      try {
        if (status === 'unauthenticated') {
          // Try to refresh the session if not authenticated
          const result = await update();
          if (result?.error) {
            console.error('Session refresh failed:', result.error);
          }
        }
      } catch (error) {
        console.error('Session check error:', error);
      } finally {
        setIsLoading(false);
      }
    };

    checkSession();
  }, [status, update]);

  // Set mounted state
  useEffect(() => {
    setMounted(true);
  }, []);

  // Handle click outside for user menu
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Toggle theme
  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  // Toggle mobile menu
  const toggleMobileMenu = () => {
    setMobileMenuOpen(!mobileMenuOpen);
  };

  // Close mobile menu
  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
  };

  // Handle sign out
  const handleSignOut = async () => {
    try {
      await nextAuthSignOut({ callbackUrl: '/auth/login' });
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  // Show loading state only during initial load
  if (!mounted || (isLoading && !session)) {
    return (
      <header className="fixed top-0 left-0 z-50 w-full bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm border-b border-gray-200 dark:border-gray-700">
        <div className="container flex h-20 items-center justify-between">
          <div className="animate-pulse h-8 w-32 bg-gray-200 dark:bg-gray-700 rounded"></div>
          <div className="animate-pulse h-8 w-20 bg-gray-200 dark:bg-gray-700 rounded"></div>
        </div>
      </header>
    );
  }

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-white dark:bg-gray-900 shadow-sm">
      <div className="container flex h-20 items-center">
        {/* Logo */}
        <div className="flex items-center gap-2 absolute left-4">
          <Link 
            href="/" 
            className="relative inline-flex items-center justify-center overflow-hidden font-medium transition-all rounded-lg group py-2 px-4 h-11 no-underline hover:no-underline" 
            onClick={closeMobileMenu}
          >
            <ChefHat className="h-6 w-6 text-green-600 dark:group-hover:text-white group-hover:text-white transition-colors duration-300 z-10" />
            <span className="text-2xl md:text-[1.75rem] font-bold bg-gradient-to-r from-green-600 to-green-400 bg-clip-text text-transparent dark:group-hover:text-white group-hover:text-green-700 dark:group-hover:from-white dark:group-hover:to-white group-hover:from-green-700 group-hover:to-green-600 transition-all duration-300 z-10 ml-2">
              SavoryFlavors
            </span>
            <span className="absolute bottom-0 left-0 w-0 h-0 transition-all duration-500 ease-out transform rounded-full bg-green-600 dark:group-hover:bg-green-600 group-hover:bg-green-100 group-hover:w-48 group-hover:h-48 group-hover:-ml-2 group-hover:translate-x-full group-hover:translate-y-full"></span>
          </Link>
        </div>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center justify-center flex-1 space-x-2">
          {[
            { href: "/", label: "Home" },
            { href: "/recipes", label: "Recipes" },
            { href: "/cuisines", label: "Cuisines" },
            { href: "/fitsavory", label: "FitSavory", isSpecial: true, requiresAuth: true },
            { href: "/favorites", label: "Favorites" },
            { href: "/community", label: "Community" }
          ].map((item) => (
            <div key={item.href}>
              {item.requiresAuth ? (
                <button
                  onClick={() => {
                    if (status === 'authenticated') {
                      window.location.href = item.href;
                    } else {
                      requireAuth('access FitSavory features');
                    }
                  }}
                  className={`
                    relative inline-flex items-center justify-center overflow-hidden font-medium transition-all rounded-lg group py-2 px-4 h-11
                    text-[0.95rem] leading-snug mx-0.5
                    ${item.isSpecial
                      ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-lg hover:shadow-green-400/30'
                      : 'bg-gray-100 dark:bg-gray-800/30 text-gray-700 dark:text-gray-200 hover:text-green-600 dark:hover:text-green-400'}
                  `}
                >
                  <span className={`absolute bottom-0 left-0 w-0 h-0 transition-all duration-500 ease-out transform rounded-full ${item.isSpecial ? 'bg-emerald-600' : 'bg-green-600'} group-hover:w-48 group-hover:h-48 group-hover:-ml-2 group-hover:translate-x-full group-hover:translate-y-full`}></span>
                  <span className={`relative w-full text-left transition-colors duration-300 ease-in-out font-[500] ${
                    item.isSpecial
                      ? 'group-hover:text-white'
                      : 'group-hover:text-gray-900 dark:group-hover:text-white'
                  }`}>
                    {item.label}
                  </span>
                </button>
              ) : (
                <Link
                  href={item.href}
                  className={`
                    relative inline-flex items-center justify-center overflow-hidden font-medium transition-all rounded-lg group py-2 px-4 h-11
                    text-[0.95rem] leading-snug mx-0.5
                    ${item.isSpecial
                      ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-lg hover:shadow-green-400/30'
                      : 'bg-gray-100 dark:bg-gray-800/30 text-gray-700 dark:text-gray-200 hover:text-green-600 dark:hover:text-green-400'}
                  `}
                >
                  <span className={`absolute bottom-0 left-0 w-0 h-0 transition-all duration-500 ease-out transform rounded-full ${item.isSpecial ? 'bg-emerald-600' : 'bg-green-600'} group-hover:w-48 group-hover:h-48 group-hover:-ml-2 group-hover:translate-x-full group-hover:translate-y-full`}></span>
                  <span className={`relative w-full text-left transition-colors duration-300 ease-in-out font-[500] ${
                    item.isSpecial
                      ? 'group-hover:text-white'
                      : 'group-hover:text-gray-900 dark:group-hover:text-white'
                  }`}>
                    {item.label}
                  </span>
                </Link>
              )}
            </div>
          ))}
        </nav>

        <div className="flex items-center gap-2 absolute right-4">
          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-md hover:bg-accent"
            aria-label="Toggle theme"
          >
            {mounted ? (
              theme === 'dark' ? (
                <Sun className="h-5 w-5" />
              ) : (
                <Moon className="h-5 w-5" />
              )
            ) : (
              <div className="h-5 w-5" />
            )}
          </button>

          {/* Game Controller Button */}
          <button
            className="p-2 rounded-md hover:bg-accent relative group"
            aria-label="Play Memory Game"
            onClick={() => setShowMemoryGame(true)}
          >
            <Gamepad2 className="h-5 w-5 text-gray-700 dark:text-gray-200 group-hover:text-green-600 dark:group-hover:text-green-400 transition-colors" />
          </button>
          
          {/* Memory Game Modal */}
          {showMemoryGame && (
            <MemoryGame onClose={() => setShowMemoryGame(false)} canRecord={status === 'authenticated'} />
          )}

          {/* Messages Button */}
          {status === 'authenticated' && (
            <button
              className="p-2 rounded-md hover:bg-accent relative group"
              aria-label="View messages"
            >
              <MessageCircle className="h-5 w-5 text-gray-700 dark:text-gray-200 group-hover:text-green-600 dark:group-hover:text-green-400 transition-colors" />
              <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-red-500 text-white text-[10px] flex items-center justify-center">
                3
              </span>
            </button>
          )}

          {/* Mobile Menu Button */}
          <button
            className="p-2 rounded-full md:hidden hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors duration-200"
            onClick={toggleMobileMenu}
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? (
              <X className="h-6 w-6 text-gray-700 dark:text-gray-200" />
            ) : (
              <Menu className="h-6 w-6 text-gray-700 dark:text-gray-200" />
            )}
          </button>

          {/* Desktop User Menu */}
          <div className="hidden md:flex items-center gap-2">
            {isLoading ? (
              <div className="h-8 w-20 bg-gray-200 dark:bg-gray-700 rounded-md animate-pulse"></div>
            ) : status === 'authenticated' ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setUserMenuOpen(!userMenuOpen);
                  }}
                  className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                  aria-haspopup="menu"
                  aria-expanded={userMenuOpen}
                >
                  {session?.user?.image ? (
                    <img 
                      src={session.user.image} 
                      alt="Profile" 
                      className="w-6 h-6 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center text-xs font-medium text-gray-600 dark:text-gray-300">
                      {session?.user?.name?.charAt(0) || 'U'}
                    </div>
                  )}
                  <ChevronDown className={`h-4 w-4 text-gray-500 transition-transform ${userMenuOpen ? 'transform rotate-180' : ''}`} />
                </button>
                {userMenuOpen && (
                  <div 
                    className="absolute right-0 mt-1 w-48 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-md shadow-lg py-1 z-50"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Link
                      href="/profile"
                      className="flex items-center px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                      onClick={() => setUserMenuOpen(false)}
                    >
                      <User className="w-4 h-4 mr-2" />
                      Profile
                    </Link>
                    <button
                      onClick={async (e) => {
                        e.stopPropagation();
                        setUserMenuOpen(false);
                        try {
                          await nextAuthSignOut({ 
                            redirect: true,
                            callbackUrl: '/auth/login' 
                          });
                          // Force a full page reload to ensure all session data is cleared
                          router.refresh();
                        } catch (error) {
                          console.error('Error during sign out:', error);
                          window.location.href = '/auth/login';
                        }
                      }}
                      className="w-full flex items-center px-4 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                    >
                      <LogOut className="w-4 h-4 mr-2" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/auth/login"
                className="inline-flex items-center px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 hover:text-green-600 dark:hover:text-green-400 transition-colors"
              >
                <LogIn className="w-4 h-4 mr-1" />
                Login
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      <div
        className={`fixed inset-0 z-50 bg-black/50 backdrop-blur-sm transition-all duration-300 ease-in-out md:hidden ${
          mobileMenuOpen ? 'opacity-100 visible' : 'opacity-0 invisible'
        }`}
        onClick={closeMobileMenu}
      >
        <div
          className={`fixed right-0 top-0 h-full w-4/5 max-w-sm bg-white dark:bg-gray-900 border-l border-gray-200 dark:border-gray-700 shadow-2xl transform transition-transform duration-300 ease-in-out ${
            mobileMenuOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex flex-col h-full p-6 overflow-y-auto">
            <div className="flex items-center justify-between mb-10">
              <div className="flex items-center space-x-3">
                <div className="p-2 rounded-full bg-green-100 dark:bg-green-900/30">
                  <ChefHat className="h-6 w-6 text-green-600 dark:text-green-400" />
                </div>
                <span className="text-2xl md:text-[1.75rem] font-bold bg-gradient-to-r from-green-600 to-green-400 bg-clip-text text-transparent">
                  SavoryFlavors
                </span>
              </div>
              <button
                onClick={closeMobileMenu}
                className="p-2 -mr-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
                aria-label="Close menu"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <nav className="flex-1 space-y-2">
              {[
                { href: "/", label: "Home" },
                { href: "/recipes", label: "Recipes" },
                { href: "/cuisines", label: "Cuisines" },
                { href: "/fitsavory", label: "FitSavory", isSpecial: true, requiresAuth: true },
                { href: "/favorites", label: "Favorites" },
                { href: "/community", label: "Community" }
              ].map((item) => (
                <div key={item.href}>
                  {item.requiresAuth ? (
                    <button
                      onClick={() => {
                        if (status === 'authenticated') {
                          window.location.href = item.href;
                        } else {
                          requireAuth('access FitSavory features');
                        }
                        closeMobileMenu();
                      }}
                      className={`
                        relative inline-flex items-center justify-start overflow-hidden font-medium transition-all rounded-lg group py-3 px-5 my-1.5 h-14
                        text-base leading-snug
                        ${item.isSpecial
                          ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-md'
                          : 'bg-gray-100/80 dark:bg-gray-800/30 text-gray-700 dark:text-gray-200 hover:text-white dark:hover:text-white'}
                      `}
                    >
                      <span className={`absolute bottom-0 left-0 w-48 h-48 -ml-2 transition-all duration-500 ease-out transform translate-x-full translate-y-full rounded-full ${item.isSpecial ? 'bg-emerald-600' : 'bg-green-600'} group-hover:-translate-y-12 group-hover:translate-x-12`}></span>
                      <span className="relative w-full text-left transition-colors duration-300 ease-in-out group-hover:text-white">
                        {item.label}
                      </span>
                    </button>
                  ) : (
                    <Link
                      href={item.href}
                      onClick={closeMobileMenu}
                      className={`
                        relative inline-flex items-center justify-start overflow-hidden font-medium transition-all rounded-lg group py-3 px-5 my-1.5 h-14
                        text-base leading-snug
                        ${item.isSpecial
                          ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-md'
                          : 'bg-gray-100/80 dark:bg-gray-800/30 text-gray-700 dark:text-gray-200 hover:text-white dark:hover:text-white'}
                      `}
                    >
                      <span className={`absolute bottom-0 left-0 w-48 h-48 -ml-2 transition-all duration-500 ease-out transform translate-x-full translate-y-full rounded-full ${item.isSpecial ? 'bg-emerald-600' : 'bg-green-600'} group-hover:-translate-y-12 group-hover:translate-x-12`}></span>
                      <span className="relative w-full text-left transition-colors duration-300 ease-in-out group-hover:text-white">
                        {item.label}
                      </span>
                    </Link>
                  )}
                </div>
              ))}
            </nav>

            <div className="pt-6 mt-auto border-t border-gray-200 dark:border-gray-800">
              {session ? (
                <button
                  onClick={handleSignOut}
                  className="w-full py-3 px-4 text-center text-base font-semibold text-white bg-red-500 hover:bg-red-600 rounded-lg transition-colors"
                >
                  Sign Out
                </button>
              ) : (
                <button
                  onClick={() => {
                    window.location.href = '/';
                    closeMobileMenu();
                  }}
                  className="w-full py-3 px-4 text-center text-base font-semibold text-white bg-olive-600 hover:bg-olive-700 rounded-lg transition-colors"
                >
                  <Utensils className="w-4 h-4 inline mr-2" />
                  Continue as Guest
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}